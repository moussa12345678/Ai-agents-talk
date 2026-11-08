// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/editor/FxPreviewLayer.tsx — P17-R2 (FR-T4-014 «تكامل العرض»)
// ═══════════════════════════════════════════════════════════════════════════
// الجسر المرحلي ب (قرار D7): طبقة معاينة واحدة لمحرك fx:v1 فوق تقريب CSS —
// الأصل (TextLayerEditable + effectsCss) يبقى طبقة العرض الأساسية بلا أي
// مسّ، وهذه الطبقة شقيقة تركب داخل سياق فضاء الصفحة نفسه (.page-canvas مع
// ضرب zoom في المواضع — نمط TextLayerEditable.tsx:959-962) فتغطي صورة PNG
// المحرك فوق تقريب CSS للكتلة المحددة فقط.
//
// دورة الحياة (قرار D1 — إبطال URL إلزامي):
//   طلب fx:v1 ← رد ok وغير محايد ← Blob([png]) ← URL.createObjectURL ←
//   <img> بلا أحداث مؤشر؛ كل إعادة تشغيل للتأثير وعند الفك تُبطل URL
//   السابق (urlRef) — الرد المتأخر بعد الإلغاء يُبَطَّل فور إنشائه.
//
// قرار الكاش (D6 — النسخة البسيطة الصحيحة): لا كاش URL مشترك على مستوى
// الوحدة (كان يتطلب عدّ مراجع للإبطال عند الإخلاء/الفك — تعقيد مرفوض
// موثّقاً)؛ الاتحاد الوحيد المحفوظ خريطة الوعود قيد التنفيذ: طلبان
// بتوقيع متطابق في الجو نفسه يتشاركان الرحلة الشبكية الواحدة، وكل مكوّن
// ينشئ URLه الخاص من نفس البايتات ويفكّه وحده — لا مشترك، لا عدّ مراجع.
//
// قرارات إضافية:
//   • neutral أو ok:false ⇒ لا رسم (null) — تقريب CSS تحته هو العرض
//     (احتياط محافظ، D7). ok:false يُحذَّر مرة واحدة لكل توقيع (console.warn).
//   • غياب العضو في window.zenith (موك jsdom/شجرة بلا جسر — نمط
//     TextLayerEditable.tsx:310) ⇒ fallback بلا رمي.
//   • zoom خاصية إضافية على الواجهة المطلوبة (التكليف نصّ على box بفضاء
//     الصفحة + التركيب داخل حاوية الكانفس) — الكانفس لا يطبّق تحويلاً على
//     الأب بل يضرب المواضع بـzoom (EditorWorkspace .page-canvas) فالضرب هنا
//     هو ما يجعل الإحداثيات تنطبق؛ مطلوب صراحةً «so coordinates line up».
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { window as zenithWin, type ZenithApiP17 } from '@renderer/windowShim';
import type { FxRenderRequest, FxRenderResponse } from '@shared/contracts/ipc';
import type { BBox } from '@shared/domain/types';
import { t } from '@shared/i18n/index';

/** حالة الجسر للشريط العلوي (EditorWorkspace يستهلك مفاتيح i18n بها) */
export type FxBridgeState = 'active' | 'fallback' | 'idle';

export interface FxPreviewLayerProps {
  blockId: string;
  /** الفرع (أ) حصراً من هذه الطبقة: {projectId, pageId, blockId} — الكومة تُقرأ في العملية الرئيسية من style الكتلة المخزنة */
  fxRequest: FxRenderRequest;
  /** الصندوق المحلول في فضاء الصفحة (bbox الطبقة — نفس مصدر TextLayerEditable) */
  box: BBox;
  /** تكبير الكانفس — المواضع تُضرب به كما في TextLayerEditable.tsx:959-962 */
  zoom: number;
  /** تحكم التركيب: false ⇒ لا طلب ولا رسم */
  visible: boolean;
  /** إبلاغ اختياري بالنتيجة (active/fallback/idle) — شريط الحالة في EditorWorkspace */
  onResult?: (state: FxBridgeState) => void;
}

/** الوجه الحرسي — موك jsdom قد يفتقد العضو (نمط TextLayerEditable.tsx:310) */
type FxBridge = Partial<Pick<ZenithApiP17, 'fxRender'>>;

// ── حالة الوحدة: خريطة الرحلات قيد التنفيذ (توقيع ← وعد) + تحذير ok:false مرة ──
const inFlightFx = new Map<string, Promise<FxRenderResponse>>();
const warnedSignatures = new Set<string>();

/** توقيع طلب رخيص — JSON مستقر للطلب الخام (نمط مفتاح كاش D6 في R1) */
function requestSignature(req: FxRenderRequest): string {
  return JSON.stringify(req);
}

/** رحلة fx:v1 بتوقيعها — اتحاد الرحلات المتطابقة الجارية (خريطة الوحدة) */
function fetchFx(fxFn: NonNullable<FxBridge['fxRender']>, sig: string, req: FxRenderRequest): Promise<FxRenderResponse> {
  const existing = inFlightFx.get(sig);
  if (existing) return existing;
  const p = fxFn(req);
  inFlightFx.set(sig, p);
  void p
    .catch(() => {}) // إزالة الخريطة حتى عند الرفض — المستهلك يعالج خطأه
    .finally(() => {
      if (inFlightFx.get(sig) === p) inFlightFx.delete(sig);
    });
  return p;
}

export function FxPreviewLayer({ blockId, fxRequest, box, zoom, visible, onResult }: FxPreviewLayerProps) {
  const locale = useStore((s) => s.locale);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  // urlRef يملك URL الحي — مصدر الحقيقة للإبطال (D1) بمعزل عن دورة رسم React
  const urlRef = useRef<string | null>(null);
  // مرجع رد الإبلاغ — لا يعيد إطلاق التأثير عند هوية المستدعي الجديدة
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const sig = requestSignature(fxRequest);

  useEffect(() => {
    if (!visible) {
      onResultRef.current?.('idle');
      return;
    }
    // بداية الرحلة: تصفير الحالة السابقة (تحديد جديد ⇒ لا ادعاء قديم في الشريط)
    onResultRef.current?.('idle');
    const fxFn = (zenithWin.zenith as FxBridge).fxRender;
    if (typeof fxFn !== 'function') {
      // لا قناة (موك jsdom/شجرة بلا جسر) — تقريب CSS يبقى العرض، بلا رمي
      onResultRef.current?.('fallback');
      return;
    }

    let cancelled = false; // حماية الردود المتجاوزة (blockId/توقيع تغيّرا أثناء الانتظار)

    fetchFx(fxFn, sig, fxRequest)
      .then((resp) => {
        if (cancelled) return;
        if (!resp || typeof resp !== 'object') {
          onResultRef.current?.('fallback');
          return;
        }
        if (resp.neutral || !resp.ok) {
          // محايد/فاشل ⇒ لا رسم — تقريب CSS تحته هو العرض (D7)
          if (!resp.ok && !warnedSignatures.has(sig)) {
            warnedSignatures.add(sig); // تحذير واحد لكل توقيع (لا إغراق اللوج)
            console.warn(`[fx:v1] فشل رندر التأثيرات — الكتلة ${blockId}`, resp.issues);
          }
          onResultRef.current?.('fallback');
          return;
        }
        const png = resp.png;
        if (!(png instanceof Uint8Array) || png.length === 0) {
          // عقد الرد: png فارغ عند neutral/الفشل — حرس دفاعي لرد شاذ
          onResultRef.current?.('fallback');
          return;
        }
        // تخصيص البت إلى Blob — صيغة Uint8Array<ArrayBuffer> لقيد DOM BlobPart
        // (النوع المشترك Uint8Array<ArrayBufferLike> أوسع من نافذة المتصفح)
        const created = URL.createObjectURL(new Blob([png as Uint8Array<ArrayBuffer>], { type: 'image/png' }));
        if (cancelled) {
          // إلغاء إلزامي فوري (D1): الرحلة انتهت بعد إلغاء المفعّل — لا تسريب
          URL.revokeObjectURL(created);
          return;
        }
        urlRef.current = created;
        setImgUrl(created);
        onResultRef.current?.('active');
      })
      .catch(() => {
        if (cancelled) return;
        onResultRef.current?.('fallback'); // فشل صامت مصنَّف — CSS يبقى
      });

    return () => {
      cancelled = true;
      // الإبطال الإلزامي (قرار D1): إعادة تشغيل التأثير أو الفك — URL السابق يُبطل
      if (urlRef.current !== null) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
      setImgUrl(null);
    };
    // (لا قاعدة exhaustive-deps في إعداد المستودع — التوقيع يغطي fxRequest بالبت)
  }, [blockId, sig, visible]);

  if (!visible || imgUrl === null) return null;

  return (
    <img
      data-testid="fx-preview-img"
      src={imgUrl}
      alt={t('editor.fxPreviewEngine', locale)}
      draggable={false}
      style={{
        position: 'absolute',
        left: box.x * zoom,
        top: box.y * zoom,
        width: box.w * zoom,
        height: box.h * zoom,
        pointerEvents: 'none',
        userSelect: 'none',
        // فوق تقريب CSS للكتلة نفسها (D7 — الطبقة الشقيقة) وتحت جلسة التحرير
        // (.text-layer.editing يعلو بzIndex 10 — سطح الكتابة لا يُحجب)
        zIndex: 5,
      }}
    />
  );
}
