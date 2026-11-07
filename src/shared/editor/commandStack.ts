// CommandStack — نواة التراجع/الإعادة القابلة للتسلسل (PHASE 16)
// نفس الناقل يستخدمه المستخدم والوكيل (ADR-0007) — كل تعديل AI يظهر هنا بقابلية التراجع.
// P16-C04 (S3R · B03 §5): دمج جلسة تحريرية بفواصل — قمة المكدس فقط · نفس المفتاح · بلا زمن.
// [P16-E02 · هبوط D04] هذا الملف = hatchery/D04/commandStack.coalesced.ts الحرفي (لقطات
// P16-C04 §2 C1-C11 + تعديلا D04fix الموثقان) بعد تصحيح وحيد لمسار الاستيراد الرسمي:
// './types.copy' (نسخة الحاضنة المحلية المطابقة بالبت لـsrc/shared/domain/types — sha256
// موثق في probes/P16-D04.out.txt) ⇒ '../domain/types'. لا تغيير واحد بالبايتات عداه.
// [D04fix] عن لقطات C04 الحرفية: (1) إمحاء فرع الإعادة في execute صار قبل فحص الدمج (عقد Qt
// push والدبوس 59-67)، (2) جسم sealRun الخاص دُمج في closeRun — المضافات العمومية.closeRun
// + redoCount حصراً. كلا التعديلين محفوظا السلوك على مسارات C04 كلها (مثبت بالمسبار D04).

import type { Actor, SerializedCommand } from '../domain/types';

export interface CommandApplier {
  apply: (payload: unknown) => void;
  applyInverse: (inverse: unknown) => void;
}

/** P16-C04: خطافات مراقبة اختيارية — قناة الإعلان (لا فقد صامت) وإشعار ختم الجريان */
export interface StackHooks {
  /** مرةً عند طرد أقدم أمر (سقف undoStack أو قصّ restore) — القناة المعلنة (§4) */
  onEvict?: (cmd: SerializedCommand) => void;
  /** مرةً عند ختم جريان (أمر مدموج اكتمل) أو أمر منفرد بلا مفتاح (جلسة من 1) —
   *  لحظة كتابة صف history الواحد للمستهلك (المتجر) */
  onRunClose?: (cmd: SerializedCommand) => void;
}

/** صمام أمان الجريان (B03 §3-ب): 200 عملية مدموجة كحد أقصى ثم جلسة جديدة */
const RUN_OPS_CAP = 200;

export class CommandStack {
  private undoStack: SerializedCommand[] = [];
  private redoStack: SerializedCommand[] = [];
  private rev = 0;
  /** مفتاح الجريان المفتوح — null = لا دمج. الفواصل تصل closeRun لا الساعة */
  private runKey: string | null = null;
  private runOps = 0;

  constructor(
    private applier: CommandApplier,
    private max = 200,
    private hooks: StackHooks = {},
  ) {}

  get revision(): number {
    return this.rev;
  }
  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }
  get undoCount(): number {
    return this.undoStack.length;
  }
  /** P16-C04: عمق الإعادة الفعلي — يغذي redoLen الحقيقي (كان canRedo?1:0 يكذب) */
  get redoCount(): number {
    return this.redoStack.length;
  }
  get commands(): readonly SerializedCommand[] {
    return this.undoStack;
  }

  /** ينفّذ payload فوراً ويسجّل inverse للتراجع — أو يدمجه في الجريان المفتوح (S3R) */
  execute(
    kind: string,
    payload: unknown,
    inverse: unknown,
    label: string,
    opts: { actor?: Actor; providerId?: string | null; coalesceKey?: string } = {},
  ): SerializedCommand {
    const cmd: SerializedCommand = {
      kind,
      payload,
      inverse,
      label,
      actor: opts.actor ?? 'user',
      providerId: opts.providerId ?? null,
      ts: Date.now(),
    };
    // [D04fix] عقد Qt push(): «If commands were undone before cmd was pushed, the current
    // command and all commands above it are deleted» — إمحاء فرع الإعادة قبل أي فحص دمج
    // (الدبوس 59-67): أي execute بعد undo يبدأ من فرع فارغ حكماً مهما كان قرار الدمج.
    if (this.redoStack.length > 0) this.redoStack = [];
    const top = this.undoStack[this.undoStack.length - 1];
    // S3R (P16-C04 · B03 §5): قمة المكدس فقط · نفس المفتاح · بلا نافذة زمنية.
    // حد الفاعل (A02 §7-9/ADR-0007): لا يُدمج وكيل مع مستخدم. الصمام: 200 عملية/جريان.
    // (إبطال runKey عند undo/redo/restore/clear أدناه يضمن أن الجريان المفتوح — إن وُجد —
    // هو دائماً قمة المكدس نفسها، والفرعَ فارغ: مثبت بالاستقراء على مسارات الفتح/الختم.)
    // P18-R2 (F02-06): الحارس `!= null` لا `!== undefined` — null العدائي (عبر as-any)
    // كان يمر الحارسين فيُزرع runKey=null كجلسة بلا ختم؛ الآن null ⇒ أمر بلا مفتاح
    // = جلسة-من-1 مختومة فوراً (فرع else أدناه).
    const merge =
      opts.coalesceKey != null &&
      this.runKey !== null &&
      this.runKey === opts.coalesceKey &&
      top !== undefined &&
      top.actor === cmd.actor &&
      this.runOps < RUN_OPS_CAP;
    this.applier.apply(payload);
    if (merge) {
      // استبدال المرجع (كائن NEW) — يغلق تسريب serialize()/commands المرجعي (A02 §6):
      // النسخ القديمة من serialize ترى الأمر مجمّداً لا متحولاً.
      // payload=الأحدث · inverse=الأول: صحيح بالبت للقطات الكاملة (B03 §4 «✓ سليم»)
      const merged: SerializedCommand = {
        ...top,
        payload: cmd.payload,
        inverse: top.inverse,
        ts: cmd.ts, // ts للعرض/الفرز فقط — لا دور له في قرار الدمج
        label: `${top.label} (×${this.runOps + 1})`, // B03 §5-إصلاح 7: تسمية مقروءة
      };
      this.undoStack[this.undoStack.length - 1] = merged;
      this.runOps++;
      this.rev++; // redoStack مُحٍ بالفعل أعلاه (قبل فحص الدمج) — الجريان المفتوح يستلزم فرعاً فارغاً
      return merged;
    }
    // أمر جديد: ختم الجريان السابق أولاً — ترتيب صفوف التاريخ: السابق قبل اللاحق
    this.closeRun();
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.max) {
      const evicted = this.undoStack.shift()!;
      this.hooks.onEvict?.(evicted); // إعلان الطرد — لا فقد صامت (A02: 250⇒فقد 50)
    }
    this.rev++;
    if (opts.coalesceKey != null) {
      // P18-R2 (F02-06): null ⇒ فرع else (جلسة-من-1 مختومة فوراً) — لا يُزرع runKey=null
      this.runKey = opts.coalesceKey;
      this.runOps = 1;
    } else {
      // أمر بلا مفتاح = جلسة من 1: تُختم فوراً — صفه يُكتب بنفس الترتيب الحرفي الحالي
      this.hooks.onRunClose?.(cmd);
    }
    return cmd;
  }

  undo(): SerializedCommand | null {
    this.closeRun(); // undo يختم الجلسة ويُبطل سياق دمجها (runKey=null) قبل pop — صف المدموج يُكتب أولاً
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    this.applier.applyInverse(cmd.inverse);
    this.redoStack.push(cmd);
    this.rev++;
    return cmd;
  }

  redo(): SerializedCommand | null {
    // P18-R2 (F02-02): الختم قبل تطبيق الإعادة — كان الإصفار اليدوي (runKey=null;
    // runOps=0) يُسقط سياق الجريان المفتوح بلا ختم فلا يُكتب صف history له أبداً؛
    // closeRun يبطل المفتاح/العدّ **ويكتب** الصف عبر onRunClose (نفس عقد undo/clear).
    this.closeRun();
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    this.applier.apply(cmd.payload);
    this.undoStack.push(cmd);
    this.rev++;
    return cmd;
  }

  /** استعادة حالة محفوظة (بعد إعادة فتح المشروع) */
  restore(commands: SerializedCommand[]): void {
    // P18-R2 (F02-03): ختم الجريان المفتوح قبل الاستبدال — صف history للجريان القائم
    // يُكتب (onRunClose) على المكدس القديم قبل ابتلاعه، لا يتمه صامتاً كالإصفار اليدوي.
    this.closeRun();
    const capped = [...commands];
    const overflow = capped.length - this.max;
    if (overflow > 0) {
      // A02 §6 [RESTORE]: كان قصّاً صامتاً (250⇒200) — الآن معلَن عبر القناة نفسها
      for (const ev of capped.splice(0, overflow)) this.hooks.onEvict?.(ev);
    }
    this.undoStack = capped;
    this.redoStack = [];
    this.rev++; // runKey/runOps صارا null/0 حكماً (closeRun أعلاه — الإصفار اليدوي القديم صار بلا فائدة)
  }

  serialize(): SerializedCommand[] {
    // P18-R2 (F02-04): نسخة عميقة — تحوير النسخة لا يسرّب للمكدس
    const deep = (v: unknown): unknown =>
      typeof structuredClone === 'function' ? structuredClone(v) : (JSON.parse(JSON.stringify(v)) as unknown);
    return this.undoStack.map((c) => ({ ...c, payload: deep(c.payload), inverse: deep(c.inverse) }));
  }

  clear(): void {
    this.closeRun(); // صف الجريان المفتوح يُكتب قبل مسح سجل الصفحة (store.ts openPage)
    this.undoStack = [];
    this.redoStack = [];
    this.runKey = null;
    this.runOps = 0;
  }

  /** S3R: ختم الجلسة التحريرية المفتوحة — يستدعيه المتجر عند الفواصل الظاهرة
   *  (selectLayer · blur · تبديل كتلة عبر UI) وتستدعيه النواة داخلياً عند كل فاصل
   *  (أمر مغاير · undo · clear) — يعيد الأمر المختوم أو null.
   *  [D04fix] جسم sealRun مُدمَج هنا حرفياً: المضافات العمومية تبقى closeRun + redoCount
   *  فقط (عقد C04 — لا عضو ثالث على النموذج الأولي). */
  closeRun(): SerializedCommand | null {
    if (this.runKey === null) return null;
    const sealed = this.undoStack[this.undoStack.length - 1] ?? null;
    this.runKey = null;
    this.runOps = 0;
    if (sealed) this.hooks.onRunClose?.(sealed);
    return sealed;
  }
}
