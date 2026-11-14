// ═══════════════════════════════════════════════════════════════════════════
// src/renderer/editor/CleanupReviewPanel.tsx — STAGE 05 · PHASE 16 (rows 17/18)
// ═══════════════════════════════════════════════════════════════════════════
// لوحة مراجعة التنظيف الموحّدة: المقارنة قبل/بعد (بند المصفوفة 17 · FR-T5-011)
// وسير القبول/الرفض مع تثبيت حالات المراجعة (بند 18 · FR-T5-014) — إغلاق S5-006.
// مكوّن شقيق خامس بنمط FindReplacePanel/ReviewListPanel (تحكيم 16-7): حالة محلية،
// المتجر للقراءة فقط (currentProject/currentPageId/pages/regions/locale عبر
// منتقيات نحيلة)، والجسر عبر windowShim بوجه Partial حارسي — موك jsdom/شجرة
// بلا جسر قد تفتقد العضو فلا رمي أبداً (سطر noChannel inline).
//
// قرارات (تحكيمات 16-1..16-9):
//   • جانب «القبل» = file://<originalPath> القائمة أصلاً (تحكيم 16-1 — الأصل
//     لا يعبر IPC مرتين)؛ جانب «بعد» = base64 المرشّح من cleanup:candidate-image.
//   • المقارنة ثلاثية الأوضاع (تحكيم 16-8): جنباً إلى جنب / منزلق تراكب
//     (clipPath inset يقوده range) / فرق بكسلي يُحسب رندرر-side على canvas —
//     jsdom بلا حزمة canvas يعيد getContext null ⇒ سطر انحدار رشيق بلا رمي،
//     والكانفس المدنّس (file://) يُحاصر بمحاولة/التقاط (لا قناة فرق جديدة).
//   • قضايا المراجعة = CleanupIssueKind المجمد حرفياً (تحكيم 16-6 — الاتحاد
//     لا يُعاد تجميده)؛ الأكواد تُعرض خاماً (نمط أكواد qc) والشدة الافتراضية
//     'warning' (لا منتقي لكل قضية — خارج نطاق البند 18).
//   • إرسال text-removal يحترم XOR عقد 16-5 حرفياً: القناع (إن كُتب) يتقدّم
//     ويُصفّر regionId كي يُبنى الطلب صالحاً دائماً؛ تنظيف الفقاعات/ترميم
//     الخلفية يتطلبان منطقة (زر معطّل بلا منطقة).
//   • الحالات خاماً كما وصلت (FR-T5-011 — لا نجاح مزيف): شارة الحالة النصية
//     وسلاسل أخطاء المهام (runResult.error وpageState.jobs[].error) تُعرض
//     حرفياً inline.
//   • عدّادات seq منفصلة لكل اتجاه (تحميل الصفحة/المرشّح/الإرسال/القرار/
//     صورة العمل) — كل فعل يبطل ما قبله في اتجاهه، وتبدّل المشروع/الصفحة
//     يبطل الجميع ويصفّر الاختيار (مرشّح الصفحة السابقة لا يصلح هنا).
//   • العنونة i18n كاملة والقرار المصنّف بالعربية (تحكيم 16-9 — التكافؤ
//     ar=en يُثبت باختبار)؛ الأصناف المفاتيحية التقنية (statuses/roles/
//     kinds/jobIds) إنجليزية خاماً — معرّفات مستقلة لا تُترجم.
// ═══════════════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useStore } from '@renderer/state/store';
import { window as zenithWin } from '@renderer/windowShim';
import type { ZenithApi } from '@shared/contracts/ipc';
import type {
  CleanupCandidateImageResponse,
  CleanupIssueKind,
  CleanupPageStateResponse,
  CleanupReviewRequest,
  CleanupRunRequest,
  CleanupRunResponse,
  CleanupUndoRedoResponse,
  CleanupWorkingImageResponse,
} from '@shared/contracts/cleanupChannels';
import { t } from '@shared/i18n/index';
import type { CleanupReviewPanelProps } from './cleanupPanelTypes';

/** الوجه الحرسي — موك jsdom قد يفتقد الأعضاء (نمط FindReplacePanel.tsx:35) */
type CleanupBridge = Partial<
  Pick<ZenithApi, 'cleanupPageState' | 'cleanupCandidateImage' | 'cleanupReview' | 'cleanupRun' | 'cleanupWorkingImage' | 'cleanupUndo' | 'cleanupRedo'>
>;

/** اتحاد القضايا المجمد (P05 · تحكيم 16-6) — نسخة عرض مرتبة؛ النوع هو الحاكم:
 *  أي صنف خارج الاتحاد يرفضه المحول فوراً (لا إعادة تجميد هنا). */
const ISSUE_KINDS: readonly CleanupIssueKind[] = [
  'incomplete-removal', 'artifact', 'damaged-line-art', 'damaged-border',
  'color-mismatch', 'texture-mismatch', 'edge-artifact', 'outside-region-change',
  'wrong-dims', 'invalid-output',
];

/** أوضاع المقارنة الثلاثة (تحكيم 16-8) */
type CompareMode = 'sideBySide' | 'slider' | 'difference';

/**
 * فرق بكسلي على canvas (تحكيم 16-8) — |قبل − بعد| قناةً قناة، ألفا كاملة.
 * تعيد false عند الاستحالة (أبعاد فارغة)؛ تلوث الكانفس (file://) يرمي
 * SecurityError من getImageData فيُحاصر المستدعي بمحاولة/التقاط.
 */
function drawDifference(
  ctx: CanvasRenderingContext2D,
  cv: HTMLCanvasElement,
  before: HTMLImageElement,
  after: HTMLImageElement,
): boolean {
  const w = Math.min(before.naturalWidth || cv.width, after.naturalWidth || cv.width);
  const h = Math.min(before.naturalHeight || cv.height, after.naturalHeight || cv.height);
  if (w <= 0 || h <= 0) return false;
  cv.width = w;
  cv.height = h;
  ctx.drawImage(before, 0, 0, w, h);
  const a = ctx.getImageData(0, 0, w, h);
  ctx.drawImage(after, 0, 0, w, h);
  const b = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  for (let i = 0; i < a.data.length; i += 4) {
    out.data[i] = Math.abs(a.data[i]! - b.data[i]!);
    out.data[i + 1] = Math.abs(a.data[i + 1]! - b.data[i + 1]!);
    out.data[i + 2] = Math.abs(a.data[i + 2]! - b.data[i + 2]!);
    out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return true;
}

export function CleanupReviewPanel({ onClose }: CleanupReviewPanelProps) {
  // قراءة فقط — منتقيات نحيلة (نمط FindReplacePanel.tsx:47) بلا كتابة متجر
  const locale = useStore((s) => s.locale);
  const projectId = useStore((s) => s.currentProject?.id ?? null);
  const pageId = useStore((s) => s.currentPageId);
  const pages = useStore((s) => s.pages);
  const regions = useStore((s) => s.regions);
  const page = pageId !== null ? (pages.find((p) => p.id === pageId) ?? null) : null;
  const ready = projectId !== null && pageId !== null;

  // ── حالة الصفحة (cleanup:page-state) ──
  const [pageState, setPageState] = useState<CleanupPageStateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── الاختيار والمقارنة ──
  const [selectedArtifactId, setSelectedArtifactId] = useState<string | null>(null);
  const [candidateImg, setCandidateImg] = useState<CleanupCandidateImageResponse | null>(null);
  const [compareMode, setCompareMode] = useState<CompareMode>('sideBySide');
  const [sliderPos, setSliderPos] = useState(50);
  const [zoomPct, setZoomPct] = useState(100);
  const [diffFailed, setDiffFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // ── نموذج الإرسال (cleanup:run) ──
  const [intent, setIntent] = useState<CleanupRunRequest['intent']>('text-removal');
  const [method, setMethod] = useState<CleanupRunRequest['method']>('traditional');
  const [regionId, setRegionId] = useState('');
  const [maskDocumentId, setMaskDocumentId] = useState('');
  const [sending, setSending] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<CleanupRunResponse | null>(null);

  // ── قرار المراجعة (cleanup:review) ──
  const [selectedIssues, setSelectedIssues] = useState<Set<CleanupIssueKind>>(() => new Set());
  const [reason, setReason] = useState('');
  const [deciding, setDeciding] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);

  // ── صورة العمل (cleanup:working-image) ──
  const [workingImage, setWorkingImage] = useState<CleanupWorkingImageResponse | null>(null);
  const [rebuilding, setRebuilding] = useState(false);

  // ── التراجع/الإعادة (cleanup:undo / cleanup:redo — PHASE 18 · تحكيم 18-8) ──
  const [undoRedoBusy, setUndoRedoBusy] = useState<'undo' | 'redo' | null>(null);
  const [undoRedoError, setUndoRedoError] = useState<string | null>(null);
  const [undoDepth, setUndoDepth] = useState<number | null>(null);
  const [redoDepth, setRedoDepth] = useState<number | null>(null);

  // عدّادات seq منفصلة لكل اتجاه — الفعل الأحدث يبطل ردود اتجاهه المتأخرة
  const pageSeqRef = useRef(0); // تحميل حالة الصفحة + المرشّح (كلاهما يملك راية loading)
  const sendSeqRef = useRef(0);
  const decideSeqRef = useRef(0);
  const workingSeqRef = useRef(0);
  // الطور 18 (اصطياد 18-W3/B1 — تحكيم مركزي 18-15): اتجاه التراجع/الإعادة
  // يمتلك عدّاده — رد متقادم (تبدّل صفحة أثناء الطيران) لا يُطبّق أبداً.
  const undoRedoSeqRef = useRef(0);

  /** تحميل حالة الصفحة — pid/pgId فارغ ⇒ تصفير بلا استدعاء ولا خطأ */
  const load = async (pid: string | null, pgId: string | null): Promise<void> => {
    const seq = ++pageSeqRef.current; // كل فعل يبطل ما قبله أولاً
    if (pid === null || pgId === null) {
      setPageState(null);
      setError(null);
      setLoading(false);
      return;
    }
    const fn = (zenithWin.zenith as CleanupBridge | undefined)?.cleanupPageState;
    if (typeof fn !== 'function') {
      // لا قناة (موك jsdom/شجرة بلا جسر) — سطر i18n لا رمي
      setError(t('editor.cleanup.noChannel', locale));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fn({ projectId: pid, pageId: pgId });
      if (pageSeqRef.current !== seq) return; // رد متجاوز — فعل أحدث يملك الحالة
      setPageState(res);
    } catch (e) {
      if (pageSeqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (pageSeqRef.current === seq) setLoading(false);
    }
  };

  /** تحميل صورة المرشّح — يشارك pageSeqRef وراية loading (رحلتا قراءة) */
  const loadCandidate = async (pid: string, pgId: string, artifactId: string): Promise<void> => {
    const fn = (zenithWin.zenith as CleanupBridge | undefined)?.cleanupCandidateImage;
    if (typeof fn !== 'function') {
      setError(t('editor.cleanup.noChannel', locale));
      return;
    }
    const seq = ++pageSeqRef.current;
    setLoading(true);
    try {
      const res = await fn({ projectId: pid, pageId: pgId, artifactId });
      if (pageSeqRef.current !== seq) return;
      setCandidateImg(res);
    } catch (e) {
      if (pageSeqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (pageSeqRef.current === seq) setLoading(false);
    }
  };

  /** اختيار مصنوع — يحدّث الاختيار ويجلب مرشّحه */
  const selectArtifact = (artifactId: string): void => {
    setSelectedArtifactId(artifactId);
    setDiffFailed(false); // مصنوع جديد ⇒ فحص الكانفس يُعاد عند دخول وضع الفرق
    if (projectId !== null && pageId !== null) {
      void loadCandidate(projectId, pageId, artifactId);
    }
  };

  // التركيب + تبدّل المشروع/الصفحة (واللغة — سلاسل الأخطاء تُعاد ترجمتها):
  // إبطال كل الرحلات الجارية ثم تصفير الاختيار (مرشّح الصفحة السابقة لا يصلح)
  // ثم التحميل. (لا قاعدة exhaustive-deps في إعداد المستودع — نمط FxPreviewLayer)
  useEffect(() => {
    pageSeqRef.current += 1;
    sendSeqRef.current += 1;
    decideSeqRef.current += 1;
    workingSeqRef.current += 1;
    undoRedoSeqRef.current += 1; // اصطياد 18-W3/B1: تبدّل الصفحة يبطل رحلة التراجع الجارية
    setSelectedArtifactId(null);
    setCandidateImg(null);
    void load(projectId, pageId);
  }, [projectId, pageId, locale]);

  // ── مصدرو جانبي المقارنة (قبل/بعد) ──
  const beforeSrc = page !== null ? `file://${page.originalPath}` : null;
  const afterSrc =
    candidateImg !== null ? `data:image/png;base64,${candidateImg.pngBase64}` : null;

  // وضع الفرق (تحكيم 16-8): فحص الكانفس أولاً (jsdom ⇒ null بلا رمي)، ثم
  // تحميل الصورتين وحساب الفرق عند اكتمالهما — أي فشل ⇒ انحدار رشيق بلا رمي.
  useEffect(() => {
    if (compareMode !== 'difference') return;
    const cv = canvasRef.current;
    if (cv === null) return;
    if (beforeSrc === null || afterSrc === null) return; // بلا مصدر ⇒ التلميح يشرح
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = cv.getContext('2d'); // jsdom بلا حزمة canvas ⇒ null (بلا رمي)
    } catch {
      ctx = null; // حرس دفاعي — لا رمي أبداً (تحكيم 16-8)
    }
    if (ctx === null) {
      setDiffFailed(true);
      return;
    }
    setDiffFailed(false);
    let cancelled = false;
    let loaded = 0;
    const imgs: HTMLImageElement[] = [new Image(), new Image()];
    const maybeDraw = (): void => {
      if (cancelled || loaded < 2) return;
      try {
        if (!drawDifference(ctx as CanvasRenderingContext2D, cv, imgs[0]!, imgs[1]!)) {
          setDiffFailed(true);
        }
      } catch {
        setDiffFailed(true); // كانفس مدنّس (file://) أو فشل قراءة ⇒ انحدار رشيق
      }
    };
    imgs.forEach((img, i) => {
      img.onload = () => {
        loaded += 1;
        maybeDraw();
      };
      img.onerror = () => {
        if (!cancelled) setDiffFailed(true);
      };
      img.src = i === 0 ? beforeSrc : afterSrc;
    });
    return () => {
      cancelled = true;
    };
  }, [compareMode, beforeSrc, afterSrc]);

  // ── إرسال المحركات (cleanup:run) ──
  // القيمة الفعلية للمنطقة: الاختيار الصريح وإلا أول منطقة من المتجر
  const regionValue = regionId !== '' ? regionId : (regions[0]?.id ?? '');
  // XOR عقد 16-5: القناع (لإزالة النص حصراً) إن كُتب يتقدّم ويُصفّر المنطقة —
  // الطلب يُبنى صالحاً دائماً (أحدهما بالضبط لإزالة النص، والمنطقة إلزامية
  // لتنظيف الفقاعات/ترميم الخلفية).
  const maskDoc = intent === 'text-removal' ? maskDocumentId.trim() : '';
  const useMask = intent === 'text-removal' && maskDoc !== '';
  const useRegion = !useMask && regionValue !== '';
  const canSend =
    !sending && ready && (intent === 'text-removal' ? useMask || useRegion : useRegion);

  const sendRun = async (): Promise<void> => {
    if (!canSend || projectId === null || pageId === null) return;
    const fn = (zenithWin.zenith as CleanupBridge | undefined)?.cleanupRun;
    if (typeof fn !== 'function') {
      setRunError(t('editor.cleanup.noChannel', locale));
      return;
    }
    const seq = ++sendSeqRef.current;
    setSending(true);
    setRunError(null);
    const req: CleanupRunRequest = {
      projectId,
      pageId,
      intent,
      method,
      regionId: useRegion ? regionValue : null,
      maskDocumentId: useMask ? maskDoc : null,
    };
    let newArtifact: string | null = null;
    try {
      const res = await fn(req);
      if (sendSeqRef.current !== seq) return; // رد متجاوز
      setRunResult(res); // الحالة/الخطأ خاماً كما وصلت (FR-T5-011)
      newArtifact = res.artifactId;
    } catch (e) {
      if (sendSeqRef.current !== seq) return;
      setRunError(e instanceof Error ? e.message : t('error.generic', locale));
      return;
    } finally {
      if (sendSeqRef.current === seq) setSending(false);
    }
    // نافذة seq أُغلقت — تحديث الحالة ثم اختيار مصنوع النتيجة تلقائياً
    await load(projectId, pageId);
    if (newArtifact !== null) {
      setSelectedArtifactId(newArtifact);
      void loadCandidate(projectId, pageId, newArtifact);
    }
  };

  // ── قرار المراجعة (cleanup:review — بند 18) ──
  const canDecide = !deciding && ready && selectedArtifactId !== null;

  const decide = async (decision: 'ACCEPTED' | 'REJECTED'): Promise<void> => {
    if (!canDecide || projectId === null || pageId === null || selectedArtifactId === null) return;
    const fn = (zenithWin.zenith as CleanupBridge | undefined)?.cleanupReview;
    if (typeof fn !== 'function') {
      setDecisionError(t('editor.cleanup.noChannel', locale));
      return;
    }
    const seq = ++decideSeqRef.current;
    setDeciding(true);
    setDecisionError(null);
    // الشدة الافتراضية 'warning' لكل قضية مختارة (تحكيم 16-6 — لا منتقي لكل قضية)
    const issues: CleanupReviewRequest['issues'] = [...selectedIssues].map((kind) => ({
      kind,
      severity: 'warning',
      note: null,
    }));
    const req: CleanupReviewRequest = {
      projectId,
      pageId,
      artifactId: selectedArtifactId,
      decision,
      reviewer: 'user',
      reason: reason || null,
      issues,
    };
    try {
      await fn(req);
      if (decideSeqRef.current !== seq) return;
      // القرار ثبت ⇒ مسح حالة الاختيار (القضايا + السبب)
      setSelectedIssues(new Set());
      setReason('');
    } catch (e) {
      if (decideSeqRef.current !== seq) return;
      setDecisionError(e instanceof Error ? e.message : t('error.generic', locale));
      return;
    } finally {
      if (decideSeqRef.current === seq) setDeciding(false);
    }
    // نافذة seq أُغلقت — تحديث الحالة وإعادة اختيار المصنوع نفسه (حالته الجديدة)
    const keep = selectedArtifactId;
    await load(projectId, pageId);
    setSelectedArtifactId(keep);
    void loadCandidate(projectId, pageId, keep);
  };

  // ── صورة العمل (cleanup:working-image) ──
  const rebuildWorking = async (): Promise<void> => {
    if (projectId === null || pageId === null) return;
    const fn = (zenithWin.zenith as CleanupBridge | undefined)?.cleanupWorkingImage;
    if (typeof fn !== 'function') {
      setError(t('editor.cleanup.noChannel', locale));
      return;
    }
    const seq = ++workingSeqRef.current;
    setRebuilding(true);
    try {
      const res = await fn({ projectId, pageId, rebuild: true });
      if (workingSeqRef.current !== seq) return;
      setWorkingImage(res);
    } catch (e) {
      if (workingSeqRef.current !== seq) return;
      setError(e instanceof Error ? e.message : t('error.generic', locale));
    } finally {
      if (workingSeqRef.current === seq) setRebuilding(false);
    }
  };

  // ── التراجع/الإعادة (تحكيم 18-8): نداء القناة ثم تحديث الحالة المحلية من الرد
  // (صورة العمل الجديدة مدمجة في رد القناة) + إعادة تحميل حالة الصفحة (الحالات
  // تغيّرت) — نمط التحديث اليدوي الموروث 16-أ لا قناة دفع. الأعماق تعرض من آخر
  // رد؛ الأزرار لا تُعطّل على عمق صفر مفترض — الرفض الصادق (UNDO_EMPTY/REDO_EMPTY)
  // يُعرض inline حرفياً (لا نجاح مزيف ولا تعطيل كاذب — انحراف 18-14 الموثّق).
  // حارس seq (اصطياد 18-W3/B1 — تحكيم 18-15): رد الصفحة السابقة لا يلمس حالة
  // الصفحة الجارية (لا أعماق فحسب — حتى راية الانشغال تُحرَس). ──
  const performUndoRedo = async (which: 'undo' | 'redo'): Promise<void> => {
    if (projectId === null || pageId === null) return;
    const bridge = zenithWin.zenith as CleanupBridge | undefined;
    const fn = which === 'undo' ? bridge?.cleanupUndo : bridge?.cleanupRedo;
    const seq = ++undoRedoSeqRef.current;
    // بادئة الخطأ لفعل بعينه (اصطياد 18-W3/B2 — تحكيم 18-15): رفض الإعادة
    // يُعرض ببادئته لا ببادئة التراجع (كان مفتاح redoError بلا مستهلك).
    const errPrefix = t(which === 'undo' ? 'editor.cleanup.undoError' : 'editor.cleanup.redoError', locale);
    if (typeof fn !== 'function') {
      setUndoRedoError(t('editor.cleanup.noChannel', locale));
      return;
    }
    setUndoRedoBusy(which);
    setUndoRedoError(null);
    try {
      const res: CleanupUndoRedoResponse = await fn({ projectId, pageId });
      if (undoRedoSeqRef.current !== seq) return; // رد متقادم — الصفحة تبدّلت (B1)
      setUndoDepth(res.ok ? res.undoDepth : undoDepth);
      setRedoDepth(res.ok ? res.redoDepth : redoDepth);
      if (!res.ok) {
        // رفض مصنَّف صادق — يُعرض حرفياً (UNDO_EMPTY/REDO_EMPTY حالات طبيعية)
        setUndoRedoError(`${errPrefix}: ${res.code}: ${res.detail}`);
      } else {
        // لا مقبولات حيّة بعد الانتقال ⇒ pngBase64 فارغ والأصل هو المعروض (د2)
        setWorkingImage({
          ok: true, pageId: res.pageId, width: res.width, height: res.height,
          mergedArtifacts: res.mergedArtifacts, pngBase64: res.pngBase64,
        });
        if (res.workingImageRefusal !== null) {
          // انتقال ناجح + رفض بناء منفصل (فصل صادق 18-4/6) — يُعرض كلاهما
          setUndoRedoError(
            `${errPrefix}: ${res.workingImageRefusal.code}: ${res.workingImageRefusal.detail}`,
          );
        }
        // الحالات تغيّرت — إعادة تحميل حالة الصفحة (تحديث يدوي — نمط 16-أ)
        void load(projectId, pageId);
      }
    } catch (e) {
      if (undoRedoSeqRef.current !== seq) return; // B1
      setUndoRedoError(`${errPrefix}: ${e instanceof Error ? e.message : t('error.generic', locale)}`);
    } finally {
      // الراية تُحرَس بالعدّاد نفسه: نداء أحدث (أو تبدّل صفحة) يملكها الآن —
      // finally المتقادم لا يُصفّر انشغال النداء الجاري (B1).
      if (undoRedoSeqRef.current === seq) setUndoRedoBusy(null);
    }
  };

  const toggleIssue = (kind: CleanupIssueKind, checked: boolean): void => {
    const next = new Set(selectedIssues);
    if (checked) next.add(kind);
    else next.delete(kind);
    setSelectedIssues(next);
  };

  const reviews =
    selectedArtifactId !== null ? (pageState?.reviewsByArtifact[selectedArtifactId] ?? []) : [];

  // ── كتل جانبي المقارنة (تُعاد عبر الأوضاع) ──
  const beforeBlock =
    beforeSrc !== null ? (
      <img
        data-testid="compare-before"
        src={beforeSrc}
        alt={t('editor.cleanup.beforeFallback', locale)}
        draggable={false}
        style={{ width: '100%', display: 'block' }}
      />
    ) : (
      <div className="find-replace-result">{t('editor.cleanup.beforeFallback', locale)}</div>
    );
  const afterImg =
    afterSrc !== null ? (
      <img
        data-testid="compare-after"
        src={afterSrc}
        alt={t('editor.cleanup.after', locale)}
        draggable={false}
        style={{ width: '100%', display: 'block' }}
      />
    ) : null;

  return (
    <div className="find-replace-panel" data-testid="cleanup-panel">
      <div className="find-replace-row">
        <h4>{t('editor.cleanup.title', locale)}</h4>
        {/* التراجع/الإعادة (PHASE 18 · تحكيم 18-8) — عمقان من آخر رد */}
        <button
          data-testid="cleanup-undo"
          disabled={!ready || undoRedoBusy !== null}
          onClick={() => void performUndoRedo('undo')}
        >
          {t('editor.cleanup.undo', locale)}
          {undoDepth !== null ? ` (${undoDepth})` : ''}
        </button>
        <button
          data-testid="cleanup-redo"
          disabled={!ready || undoRedoBusy !== null}
          onClick={() => void performUndoRedo('redo')}
        >
          {t('editor.cleanup.redo', locale)}
          {redoDepth !== null ? ` (${redoDepth})` : ''}
        </button>
        <button
          data-testid="cleanup-refresh"
          disabled={loading || !ready}
          onClick={() => void load(projectId, pageId)}
        >
          {t('editor.cleanup.refresh', locale)}
        </button>
        {onClose && (
          <button data-testid="cleanup-close" onClick={onClose}>
            {t('common.close', locale)}
          </button>
        )}
      </div>
      {undoRedoError !== null && (
        <div className="find-replace-result error" data-testid="undo-redo-error">
          {undoRedoError}
        </div>
      )}

      {/* الحالة — سطر inline بأسلوب i18n (لا toast — نمط FindReplacePanel) */}
      {loading && (
        <div className="find-replace-result" data-testid="cleanup-loading">
          {t('editor.cleanup.loading', locale)}
        </div>
      )}
      {error !== null && (
        <div className="find-replace-result error" data-testid="cleanup-error">
          {t('editor.cleanup.error', locale)}: {error}
        </div>
      )}
      {!ready && (
        <div className="find-replace-result" data-testid="cleanup-no-page">
          {t('editor.cleanup.noPage', locale)}
        </div>
      )}

      {ready && (
        <>
          {/* ── صندوق الإرسال: المحركات الثلاثة فوق منطقة/مستند قناع ── */}
          <div className="find-replace-row">
            <label htmlFor="cleanup-intent">{t('editor.cleanup.intent', locale)}</label>
            <select
              id="cleanup-intent"
              data-testid="run-intent"
              value={intent}
              onChange={(e) => setIntent(e.target.value as CleanupRunRequest['intent'])}
            >
              <option value="text-removal">{t('editor.cleanup.intent.text-removal', locale)}</option>
              <option value="bubble-cleanup">{t('editor.cleanup.intent.bubble-cleanup', locale)}</option>
              <option value="background-restoration">
                {t('editor.cleanup.intent.background-restoration', locale)}
              </option>
            </select>
            <label htmlFor="cleanup-method">{t('editor.cleanup.method', locale)}</label>
            <select
              id="cleanup-method"
              data-testid="run-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as CleanupRunRequest['method'])}
            >
              <option value="traditional">{t('editor.cleanup.method.traditional', locale)}</option>
              <option value="cloud-inpainting">{t('editor.cleanup.method.cloud-inpainting', locale)}</option>
            </select>
            <label htmlFor="cleanup-region">{t('editor.cleanup.region', locale)}</label>
            <select
              id="cleanup-region"
              data-testid="run-region"
              value={regionValue}
              onChange={(e) => setRegionId(e.target.value)}
            >
              {regions.length === 0 ? (
                <option value="">{t('editor.cleanup.region.none', locale)}</option>
              ) : (
                regions.map((r) => (
                  <option key={r.id} value={r.id}>{`${r.id} · ${r.type}`}</option>
                ))
              )}
            </select>
            {intent === 'text-removal' && (
              <>
                <label htmlFor="cleanup-maskdoc">{t('editor.cleanup.maskDoc', locale)}</label>
                <input
                  id="cleanup-maskdoc"
                  data-testid="run-maskdoc"
                  value={maskDocumentId}
                  onChange={(e) => setMaskDocumentId(e.target.value)}
                />
              </>
            )}
            <button className="primary" data-testid="run-send" disabled={!canSend} onClick={() => void sendRun()}>
              {sending ? t('editor.cleanup.sending', locale) : t('editor.cleanup.send', locale)}
            </button>
          </div>
          {runError !== null && (
            <div className="find-replace-result error" data-testid="run-error">
              {t('editor.cleanup.runError', locale)}: {runError}
            </div>
          )}
          {/* ناتج الإرسال خاماً — لا نجاح مزيف (FR-T5-011): الحالة كما وصلت
              وسطر الخطأ حرفياً عند وجوده */}
          {runResult !== null && (
            <div className="find-replace-result" data-testid="run-result">
              {t('editor.cleanup.job', locale)}: {runResult.jobId} · {t('editor.cleanup.status', locale)}: {runResult.status}
              {runResult.error !== null && (
                <span className="find-replace-result error" data-testid="run-result-error">
                  {' — '}{runResult.error}
                </span>
              )}
            </div>
          )}

          {/* ── المصنوعات: شارة الحالة النصية خاماً + الدور + التاريخ ── */}
          <h4>{t('editor.cleanup.artifacts', locale)}</h4>
          {pageState !== null && pageState.artifacts.length === 0 && (
            <div className="find-replace-result" data-testid="cleanup-empty">
              {t('editor.cleanup.empty', locale)}
            </div>
          )}
          {/* أخطاء المهام حرفياً كما وصلت (FR-T5-011) — بلا خطأ بلا سطر */}
          {pageState?.jobs.map((j) =>
            j.error !== null ? (
              <div key={j.id} className="find-replace-result error" data-testid="job-error">
                {j.id}: {j.error}
              </div>
            ) : null,
          )}
          {pageState !== null && pageState.artifacts.length > 0 && (
            <div data-testid="artifact-list" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {pageState.artifacts.map((a) => (
                <button
                  key={a.id}
                  data-testid="artifact-row"
                  onClick={() => selectArtifact(a.id)}
                  style={
                    a.id === selectedArtifactId
                      ? { borderColor: 'var(--accent)', borderWidth: 2, textAlign: 'start' }
                      : { textAlign: 'start' }
                  }
                >
                  <span className="badge gray" data-testid="artifact-status">{a.status}</span>
                  <span className="badge gray">{a.role}</span>
                  <span className="find-replace-result">{a.createdAt}</span>
                </button>
              ))}
            </div>
          )}

          {/* ── المقارنة قبل/بعد (بند 17) — ثلاثة أوضاع + تكبير CSS ── */}
          <div className="find-replace-row">
            <span className="badge gray">{t('editor.cleanup.compareMode', locale)}</span>
            <button data-testid="compare-sideBySide" onClick={() => setCompareMode('sideBySide')}>
              {t('editor.cleanup.compare.sideBySide', locale)}
            </button>
            <button data-testid="compare-slider" onClick={() => setCompareMode('slider')}>
              {t('editor.cleanup.compare.slider', locale)}
            </button>
            <button data-testid="compare-difference" onClick={() => setCompareMode('difference')}>
              {t('editor.cleanup.compare.difference', locale)}
            </button>
            <input
              type="range"
              data-testid="compare-zoom"
              min={10}
              max={200}
              step={5}
              value={zoomPct}
              title={t('editor.cleanup.compareMode', locale)}
              onChange={(e) => setZoomPct(Number(e.target.value))}
            />
          </div>
          <div data-testid="compare-area" style={{ width: `${zoomPct}%` }}>
            {compareMode === 'sideBySide' && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="find-replace-row">
                    <span className="badge gray">{t('editor.cleanup.before', locale)}</span>
                  </div>
                  {beforeBlock}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="find-replace-row">
                    <span className="badge gray">{t('editor.cleanup.after', locale)}</span>
                  </div>
                  {afterImg ?? (
                    <div className="find-replace-result" data-testid="compare-select-hint">
                      {t('editor.cleanup.selectArtifact', locale)}
                    </div>
                  )}
                </div>
              </div>
            )}
            {compareMode === 'slider' && (
              <>
                <div style={{ position: 'relative', width: '100%' }}>
                  {beforeBlock}
                  {afterImg !== null && (
                    <img
                      data-testid="compare-after"
                      src={afterSrc ?? ''}
                      alt={t('editor.cleanup.after', locale)}
                      draggable={false}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                      }}
                    />
                  )}
                </div>
                {afterImg === null && (
                  <div className="find-replace-result" data-testid="compare-select-hint">
                    {t('editor.cleanup.selectArtifact', locale)}
                  </div>
                )}
                <div className="find-replace-row">
                  <input
                    type="range"
                    data-testid="compare-slider-input"
                    min={0}
                    max={100}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                  />
                </div>
              </>
            )}
            {compareMode === 'difference' && (
              <>
                <canvas data-testid="diff-canvas" ref={canvasRef} />
                {diffFailed && (
                  <div className="find-replace-result" data-testid="diff-unavailable">
                    {t('editor.cleanup.diffUnavailable', locale)}
                  </div>
                )}
                {afterSrc === null && (
                  <div className="find-replace-result" data-testid="compare-select-hint">
                    {t('editor.cleanup.selectArtifact', locale)}
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── قرار المراجعة (بند 18): قضايا الاتحاد المجمد خاماً + سبب ── */}
          <h4>{t('editor.cleanup.issues', locale)}</h4>
          <div className="find-replace-row">
            {ISSUE_KINDS.map((kind) => (
              <label key={kind}>
                <input
                  type="checkbox"
                  data-testid={`issue-${kind}`}
                  checked={selectedIssues.has(kind)}
                  onChange={(e) => toggleIssue(kind, e.target.checked)}
                />
                {kind}
              </label>
            ))}
          </div>
          <div className="find-replace-row">
            <label htmlFor="cleanup-reason">{t('editor.cleanup.reason', locale)}</label>
          </div>
          <textarea
            id="cleanup-reason"
            data-testid="review-reason"
            value={reason}
            placeholder={t('editor.cleanup.reasonPlaceholder', locale)}
            onChange={(e) => setReason(e.target.value)}
            style={{ width: '100%', minHeight: 44 }}
          />
          <div className="find-replace-row">
            <button data-testid="accept-btn" disabled={!canDecide} onClick={() => void decide('ACCEPTED')}>
              {t('editor.cleanup.accept', locale)}
            </button>
            <button data-testid="reject-btn" disabled={!canDecide} onClick={() => void decide('REJECTED')}>
              {t('editor.cleanup.reject', locale)}
            </button>
            {deciding && <span className="find-replace-result">{t('editor.cleanup.deciding', locale)}</span>}
          </div>
          {decisionError !== null && (
            <div className="find-replace-result error" data-testid="decision-error">
              {t('editor.cleanup.decisionError', locale)}: {decisionError}
            </div>
          )}

          {/* ── المراجعات السابقة للمصنوع المحدد (بند 18 — التثبيت) ── */}
          {selectedArtifactId !== null && (
            <>
              <h4>{t('editor.cleanup.reviews', locale)}</h4>
              {reviews.length === 0 && (
                <div className="find-replace-result" data-testid="reviews-empty">—</div>
              )}
              {reviews.map((rv) => (
                <div key={rv.id} data-testid="review-row" className="find-replace-row">
                  <span className="badge gray">{rv.decision}</span>
                  <span className="badge gray">{rv.reviewer}</span>
                  <span className="find-replace-result">{rv.reviewedAt}</span>
                  {rv.reason !== null && (
                    <span className="find-replace-result" data-testid="review-reason-text">
                      {rv.reason}
                    </span>
                  )}
                </div>
              ))}
            </>
          )}

          {/* ── صورة العمل: إعادة بناء المقبولات الحيّة وعرضها ── */}
          <h4>{t('editor.cleanup.workingImage', locale)}</h4>
          <div className="find-replace-row">
            <button data-testid="working-rebuild" disabled={rebuilding} onClick={() => void rebuildWorking()}>
              {t('editor.cleanup.workingImage.rebuild', locale)}
            </button>
          </div>
          {workingImage !== null &&
            (workingImage.ok ? (
              workingImage.pngBase64 !== null ? (
                <div>
                  <img
                    data-testid="working-image"
                    src={`data:image/png;base64,${workingImage.pngBase64}`}
                    alt={t('editor.cleanup.workingImage', locale)}
                    style={{ maxWidth: '100%' }}
                  />
                  <div className="find-replace-result" data-testid="working-merged">
                    {workingImage.mergedArtifacts} {t('editor.cleanup.workingImage.merged', locale)}
                  </div>
                </div>
              ) : (
                <div className="find-replace-result" data-testid="working-none">
                  {t('editor.cleanup.workingImage.none', locale)}
                </div>
              )
            ) : (
              <div className="find-replace-result error" data-testid="working-error">
                {workingImage.code}: {workingImage.detail}
              </div>
            ))}
        </>
      )}
    </div>
  );
}
