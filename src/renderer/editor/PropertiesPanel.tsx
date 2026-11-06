// PropertiesPanel — خصائص الطبقة النصية المحددة (PHASE 16/17)
// P14-E05 (S23 · FR-T4-010 · C04 §7): قسم «التأثيرات» — الحد الأدنى الوظيفي:
// بوابة effectsValidate قبل كل كتابة (أول مستدعٍ إنتاجي للقناة — preload.ts:30)
// + تفعيل/إيقاف لكل نوع + مدخلات قيمه + دوران/تحجيم الكومة.
import { useState } from 'react';
import { useStore } from '../state/store';
import { t } from '@shared/i18n/index';
import type { MessageKey } from '@shared/i18n/index';
import type { TextStyle } from '@shared/domain/types';
import { EMPTY_EFFECT_STACK } from '@shared/editor/ballon';
// P15-C04 (§3): تجاوز سياسة الأرقام لكل كتلة — كتابة نمطية عبر updateTextBlock
// (أمر 'text:update' قابل للتراجع عبر CommandStack — عكسه لقطة الكتلة كاملة).
import type { DigitPolicy } from '@shared/domain/digits';
import type { TextEffect, TextEffectStack } from '@shared/editor/ballon';

const ARABIC_FONTS = ['Noto Naskh Arabic', 'Noto Sans Arabic', 'Amiri', 'Cairo', 'Tajawal'];

/** P14-E05 (B06-أ): تقاطع موضعي — قراءة/كتابة الكومة فوق النمط بلا `any` وبلا مسّ
 *  domain/types.ts (توسعة TextStyle نفسه عقد المرحلة 16 — نفس نمط S21). */
type TextStyleWithEffects = TextStyle & { effects?: TextEffectStack };
/** P15-C04: digitPolicy عبر تقاطع موضعي — بلا مسّ domain/types.ts (نمط P14 نفسه). */
type TextStyleWithDigits = TextStyle & { digitPolicy?: DigitPolicy };

/** قيم البدء عند التفعيل (C04 §7-أ — أوتاد D03/اختباراته نفسها) */
const FX_DEFAULTS: Record<TextEffect['kind'], Omit<TextEffect, 'kind'>> = {
  outline: { color: '#ffffff', widthPx: 3 },
  shadow: { color: '#000000aa', offsetX: 3, offsetY: 4, blurPx: 6 },
  glow: { color: '#00e5ff', blurPx: 8 },
  gradient: { from: '#ffd54f', to: '#e65100', angleDeg: 90 },
  hollow: { color: '#111111', widthPx: 2 },
};

/** ترتيب الإدراج القانوني — ترتيب طبقات المحرك من القاع للقمة (C01-S3) */
const FX_KIND_ORDER: readonly TextEffect['kind'][] = ['shadow', 'glow', 'outline', 'gradient', 'hollow'];

const FX_KIND_LABELS: Record<TextEffect['kind'], MessageKey> = {
  outline: 'editor.fxOutline',
  shadow: 'editor.fxShadow',
  glow: 'editor.fxGlow',
  gradient: 'editor.fxGradient',
  hollow: 'editor.fxHollow',
};

/** مواصفة حقول كل نوع للعرض — المدى من بوابة C02 إرشاداً لا تحققاً مزدوجاً */
interface FxFieldSpec {
  prop: string;
  labelKey: MessageKey;
  type: 'color' | 'number';
  min?: number;
  max?: number;
  step?: number;
}
const FX_FIELDS: Record<TextEffect['kind'], readonly FxFieldSpec[]> = {
  outline: [
    { prop: 'color', labelKey: 'editor.color', type: 'color' },
    { prop: 'widthPx', labelKey: 'editor.fxWidth', type: 'number', min: 0.5, max: 24, step: 0.5 },
  ],
  shadow: [
    { prop: 'color', labelKey: 'editor.color', type: 'color' },
    { prop: 'offsetX', labelKey: 'editor.fxOffsetX', type: 'number', min: -200, max: 200, step: 1 },
    { prop: 'offsetY', labelKey: 'editor.fxOffsetY', type: 'number', min: -200, max: 200, step: 1 },
    { prop: 'blurPx', labelKey: 'editor.fxBlur', type: 'number', min: 0, max: 40, step: 1 },
  ],
  glow: [
    { prop: 'color', labelKey: 'editor.color', type: 'color' },
    { prop: 'blurPx', labelKey: 'editor.fxBlur', type: 'number', min: 0, max: 40, step: 1 },
  ],
  gradient: [
    { prop: 'from', labelKey: 'editor.fxFrom', type: 'color' },
    { prop: 'to', labelKey: 'editor.fxTo', type: 'color' },
    { prop: 'angleDeg', labelKey: 'editor.fxAngle', type: 'number', min: 0, max: 360, step: 1 },
  ],
  hollow: [
    { prop: 'color', labelKey: 'editor.color', type: 'color' },
    { prop: 'widthPx', labelKey: 'editor.fxWidth', type: 'number', min: 0.5, max: 24, step: 0.5 },
  ],
};

/** إدراج بالموضع القانوني (shadow<glow<outline<gradient<hollow) — المعاينة نفسها
 *  ترتيب-لامعنية (byKind — D03) لكن المحرك/التصدير يعلنان هذا الترتيب. */
function insertCanonical(effects: TextEffect[], fx: TextEffect): TextEffect[] {
  const rank = (k: TextEffect['kind']) => FX_KIND_ORDER.indexOf(k);
  const i = effects.findIndex((e) => rank(e.kind) > rank(fx.kind));
  return i === -1 ? [...effects, fx] : [...effects.slice(0, i), fx, ...effects.slice(i)];
}

export function PropertiesPanel() {
  const { locale, layers, textBlocks, selectedLayerId, editingTextBlockId, updateTextBlock, runExport, importTexts, selectLayer, beginTextEdit } = useStore();
  // P14-E05 (C04 §7-أ): حالة محلية واحدة — رسالة بوابة الكاتب (inline لا toast:
  // لا قذف منبثق لكل ضغطة). لا حالة للقيم ذاتها: مصدر الحقيقة = النموذج عبر updateTextBlock.
  const [fxError, setFxError] = useState<string | null>(null);
  const tb = textBlocks.find((b) => b.layerId === selectedLayerId) ?? null;
  const layer = layers.find((l) => l.id === selectedLayerId) ?? null;
  // P16-E04 (C05 §3): الجلسة الكانفسبة لهذه الكتلة؟ — مؤشر الحالة في اللوحة
  const editingThis = tb !== null && editingTextBlockId === tb.id;

  if (!tb || !layer) {
    return (
      <div className="panel-section" style={{ flex: 1 }}>
        <h4>{t('editor.properties', locale)}</h4>
        <div style={{ color: 'var(--text-dim)' }}>{t('editor.selectLayer', locale)}</div>
      </div>
    );
  }

  // ── P14-E05 (S23): مشتقات الكومة ──
  const styleFx: TextStyleWithEffects = tb.style; // التقاطع الموضعي — بلا cast
  const stack: TextEffectStack = styleFx.effects ?? EMPTY_EFFECT_STACK; // قاعدة قراءة فقط
  const fxOf = (kind: TextEffect['kind']): TextEffect | undefined =>
    stack.effects.find((e) => e.kind === kind);

  // ── الكاتب الموحد: كل تعديل كومة يمر هنا حصراً (C04 §7-ب-1) ──
  // بوابة PL3-108-1: validateEffectStack عبر القناة الحية effects:validate
  // (preload.ts:30 → ipc.ts:305 → engineDispatch.ts:275) — أول مستدعٍ إنتاجي
  // للقناة في الكود كله (راكب S4-015). رفض ⇒ بصوت inline ولا كتابة أبداً.
  const commitStack = async (next: TextEffectStack, label = 'تعديل التأثيرات') => {
    const res = await window.zenith.effectsValidate(next);
    if (!res.ok) {
      setFxError(res.errors.join(' · ') || 'كومة تأثيرات غير صالحة');
      return;
    }
    setFxError(null);
    // B06 §8: updateTextBlock دمج كتلي لا نمطي — ننشر style كاملاً بالانتشار
    // فتعبر الكومة وكل مفاتيح النمط القائم معاً (العمى ميزة توصيل — B06 S2-ب).
    const nextStyle: TextStyleWithEffects = { ...tb.style, effects: next };
    updateTextBlock(tb.id, { style: nextStyle }, label);
  };

  // تفعيل/إيقاف نوع — الإدراج بالموضع القانوني عند التفعيل (C04 §7-ب-2)
  const toggleKind = (kind: TextEffect['kind']) => {
    const has = stack.effects.some((e) => e.kind === kind);
    const effects = has
      ? stack.effects.filter((e) => e.kind !== kind)
      : insertCanonical(stack.effects, { kind, ...FX_DEFAULTS[kind] } as TextEffect);
    void commitStack({ ...stack, effects });
  };

  // تعديل قيم نوع (C04 §7-ب-3) — الحارس num() أدناه يمنع كتابة القيم الوسيطة
  const patchKind = (kind: TextEffect['kind'], fields: Record<string, number | string>) => {
    const effects = stack.effects.map((e) => (e.kind === kind ? ({ ...e, ...fields } as TextEffect) : e));
    void commitStack({ ...stack, effects });
  };

  // حقول الكومة العلوية (C04 §7-ب-4) — opacity بعد هبوط S19 (حقل العقد)
  const patchTransform = (fields: Partial<Pick<TextEffectStack, 'rotationDeg' | 'scale'>>) => {
    void commitStack({ ...stack, ...fields });
  };

  // حارس القيم الوسيطة: NaN أثناء الكتابة (حقل فارغ جزئياً) لا يُكتب أبداً
  const num = (raw: string): number | null => {
    const v = Number(raw);
    return Number.isFinite(v) ? v : null;
  };

  return (
    <div className="panel-section" style={{ flex: 1 }}>
      <h4>{t('editor.properties', locale)}</h4>
      <div className="prop-row">
        <label>{t('editor.textPlaceholder', locale)}</label>
        {/* P16-E04 (C05 §3 · إنهاء المحرر الثاني — عيب S4-006 «نظاما تراجع
            متنافسان» يُغلق من الجذر): textarea الجانبية صارت **عرضاً خاماً
            readonly** — dir من النمط · بلا tabindex · بلا onChange: ليست قناة
            كتابة قط. الكتابة كلها عبر textarea الكانفسي المواربة
            (TextLayerEditable → updateTextBlock — المسار الواحد). */}
        <textarea
          className="side-text"
          dir={tb.style.direction}
          rows={3}
          readOnly
          tabIndex={-1}
          value={tb.text}
        />
      </div>
      <div className="prop-row">
        {/* P16-E04 (C05 §3): مؤشر «قيد التحرير في اللوحة» + زر الوصول للجلسة —
            نقرة واحدة تصل نفس الجلسة (selectLayer فاصل + beginTextEdit). */}
        {editingThis ? (
          <span className="badge gray">{t('editor.editingInCanvas', locale)}</span>
        ) : (
          <button
            type="button"
            className="edit-in-canvas"
            onClick={() => {
              selectLayer(tb.layerId);
              beginTextEdit(tb.id);
              // C05 §3: scrollIntoView للطبقة — يحتاج تخطيطاً حقيقياً (jsdom بلا
              // تخطيط — يُحرس اختيارياً بلا رمي)
              const el = document.querySelector<HTMLElement>('.text-layer.editing');
              el?.scrollIntoView?.({ block: 'center' });
            }}
          >
            {t('editor.editInCanvas', locale)}
          </button>
        )}
      </div>
      <div className="prop-row">
        <label>{t('editor.font', locale)}</label>
        <select value={tb.style.fontFamily} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, fontFamily: e.target.value } })}>
          {ARABIC_FONTS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>
      <div className="prop-row">
        <label>{t('editor.fontSize', locale)}</label>
        <input
          type="number"
          min={8}
          max={96}
          value={tb.style.fontSize}
          onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, fontSize: Number(e.target.value) } })}
        />
      </div>
      <div className="prop-row">
        <label>{t('editor.align', locale)}</label>
        <select value={tb.style.align} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, align: e.target.value as any } })}>
          <option value="start">بداية (يمين)</option>
          <option value="center">وسط</option>
          <option value="end">نهاية (يسار)</option>
        </select>
      </div>
      <div className="prop-row">
        <label>{t('editor.color', locale)}</label>
        <input type="color" value={tb.style.color} onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, color: e.target.value } })} />
      </div>
      <div className="prop-row">
        <label>{t('editor.autofit', locale)}</label>
        <input
          type="checkbox"
          checked={tb.style.autofit}
          onChange={(e) => updateTextBlock(tb.id, { style: { ...tb.style, autofit: e.target.checked } })}
        />
      </div>
      {/* P15-C04 (§3 · B01 متابعة): سياسة الأرقام لهذه الكتلة — تجاوز إعداد
          التطبيق عند التنضيد (عقد الأسبقية: حقل الكتلة يغلب). الانتشار
          {...tb.style} يحفظ كل الحقول القائمة (نمط :162/:177/:182/:190/:197). */}
      <div className="prop-row">
        <label>{t('editor.digitPolicy', locale)}</label>
        <select
          value={(tb.style as TextStyleWithDigits).digitPolicy ?? 'preserve'}
          onChange={(e) => {
            // P15-F05 (فجوة TS2353 + §4): literal inline يُرفض بالمترجم — نمط
            // المتغير المحلي (commitStack:118). preserve ⇒ undefined: JSON يسقطه
            // (DB نظيف + بصمة c79bc61b مستعادة — «أقل انزياحاً» معاد تفعيله قياساً).
            const v = e.target.value as DigitPolicy;
            const nextStyle: TextStyleWithDigits = { ...tb.style, digitPolicy: v === 'preserve' ? undefined : v };
            updateTextBlock(tb.id, { style: nextStyle }, 'تعديل سياسة الأرقام');
          }}
        >
          <option value="preserve">{t('editor.digitPolicy.preserve', locale)}</option>
          <option value="arabic-indic">{t('editor.digitPolicy.arabicIndic', locale)}</option>
          <option value="western">{t('editor.digitPolicy.western', locale)}</option>
        </select>
      </div>
      {/* P16-E04 (C05 §5 + C07-§1-⑥/2): صف الاتجاه بجوار digitPolicy — زر واحد
          (بنمط B07-§4: كاتب واحد updateTextBlock · أمر text:update واحد لكل
          تبديلة patch.style ⇒ لا دمج — coalesceKeyOf يستثنيه بنيوياً) · تبديل
          ثنائي صريح rtl↔ltr · انتشار style كامل (نمط :162/:177/:182) · aria عربي. */}
      <div className="prop-row">
        <label>{t('editor.direction', locale)}</label>
        <div className="row">
          <span className="badge gray">{tb.style.direction === 'rtl' ? t('editor.direction.rtl', locale) : t('editor.direction.ltr', locale)}</span>
          <button
            type="button"
            className="dir-toggle"
            aria-label={t('editor.direction.toggle', locale)}
            title={tb.style.direction === 'rtl' ? t('editor.direction.rtl', locale) : t('editor.direction.ltr', locale)}
            onClick={() => {
              const next = tb.style.direction === 'rtl' ? 'ltr' : 'rtl'; // B07-§4-6: ثنائي صريح (بلا auto)
              updateTextBlock(tb.id, { style: { ...tb.style, direction: next } }, 'تبديل اتجاه الكتلة');
            }}
          >
            ⇄
          </button>
        </div>
      </div>
      {/* ── P14-E05 (S23 · C04 §7-ج): قسم «التأثيرات» — يُحقن بعد صف autofit ── */}
      <h4>{t('editor.fx', locale)}</h4>
      {fxError && <div style={{ color: 'var(--danger)', fontSize: '0.85rem', margin: '0 0 8px' }}>{fxError}</div>}
      {(Object.keys(FX_FIELDS) as TextEffect['kind'][]).map((kind) => {
        const fx = fxOf(kind);
        return (
          <div key={kind} className="prop-row">
            <label>
              <input type="checkbox" checked={fx !== undefined} onChange={() => toggleKind(kind)} />{' '}
              {t(FX_KIND_LABELS[kind], locale)}
            </label>
            {fx !== undefined && (
              <div>
                {FX_FIELDS[kind].map((f) => {
                  // قراءة حقل عام على اتحاد الأنواع — cast بنيوي واحد موثَّق للعرض فقط
                  const raw = (fx as unknown as Record<string, string | number>)[f.prop];
                  return (
                    <div key={f.prop} className="prop-row" style={{ marginBottom: 4 }}>
                      <label>{t(f.labelKey, locale)}</label>
                      {f.type === 'color' ? (
                        <input
                          type="color"
                          value={String(raw ?? '#000000')}
                          onChange={(e) => patchKind(kind, { [f.prop]: e.target.value })}
                        />
                      ) : (
                        <input
                          type="number"
                          min={f.min}
                          max={f.max}
                          step={f.step}
                          value={Number(raw ?? 0)}
                          onChange={(e) => {
                            const v = num(e.target.value);
                            if (v !== null) patchKind(kind, { [f.prop]: v });
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <div className="prop-row">
        <label>{t('editor.fxRotation', locale)}</label>
        <input
          type="number"
          min={-360}
          max={360}
          step={1}
          value={stack.rotationDeg}
          onChange={(e) => {
            const v = num(e.target.value);
            if (v !== null) patchTransform({ rotationDeg: v });
          }}
        />
      </div>
      <div className="prop-row">
        <label>{t('editor.fxScale', locale)}</label>
        <input
          type="number"
          min={0.1}
          max={4}
          step={0.05}
          value={stack.scale}
          onChange={(e) => {
            const v = num(e.target.value);
            if (v !== null) patchTransform({ scale: v });
          }}
        />
      </div>
      <h4>{t('export.title', locale)}</h4>
      <div className="row">
        {(['png', 'jpg', 'pdf', 'cbz', 'zip', 'psd'] as const).map((f) => (
          <button key={f} onClick={() => void runExport(f)}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <h4>{t('editor.importText', locale)}</h4>
      <input
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const payload = JSON.parse(await file.text());
            await importTexts(payload.entries ?? payload);
          } catch {
            useStore.getState().toast('error', 'ملف نصوص غير صالح');
          }
        }}
      />
    </div>
  );
}
