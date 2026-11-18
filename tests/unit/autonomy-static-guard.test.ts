// STAGE 06 · PHASE 05 — حارس معماري ثابت لمستويات الاستقلالية (FR-T6-015 ·
// S6-N): بنمط presence-pin المستودع (supervision-static-guard المرجع) مع
// **تجريد التعليقات** قبل كل دبوس (سابقة setMembersOf في المرجع — W14-F/م5:
// نص داخل تعليق لا يخدع الدبوس) وحدود دوال بأقواس مطابقة (لا نوافذ أسطر
// تقريبية — إيجابية كاذبة مستحيلة):
//  1) سجل القرارات يكتب عمود المستوى حرفياً (INSERT بسبعة أعمدة وسبعة ?).
//  2) بوابة المستوى عند مدخل executeCommand: رفض L0 المصنف + إيقاف L1
//     موجودان حرفياً + حارس الاستبدال للمعلق القديم.
//  3) 'stop' خارج البوابة (فرامل الطوارئ تعمل في كل المستويات).
//  4) حلقة typeset تتخطى كتل المناطق المقفلة (مصفوفة الممنوع مطلقاً).
//  5) المنسق يستدعي pageGate محروساً بpageId غير معدوم وبفحص إشارة بعدها.
//  6) عقد L9: استدعاءا snapshotLevel حصراً داخل executeCommand وapprove —
//     بحدود أقواس مطابقة لا نوافذ تقريبية.
// قراءة مصدر فقط — لا استيراد إلكترون.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..');

function src(...parts: string[]): string {
  return readFileSync(join(REPO_ROOT, 'src', ...parts), 'utf8');
}

/** تجريد التعليقات (سطرية وكتلية وسلاسل توثيق) — الدبابيس بعدها لا تخدع
 *  بنص معلَّق (وراثة عقيدة setMembersOf من حارس الفازة 04) */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

/** نطاق دالة داخل الصف بحدود المسافة البادئة: من سطر توقيعها إلى أول
 *  سطر '  }' بعده (إغلاق المعاملات بلا عمق — مطابقة الأقواس الخام كانت
 *  تنهي النطاق على أقواس المعاملات `opts?: {...}` قبل جسم الدالة) */
function methodRange(lines: string[], signatureNeedle: string): { start: number; end: number } | null {
  const startIdx = lines.findIndex((l) => l.includes(signatureNeedle));
  if (startIdx === -1) return null;
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (lines[i] === '  }') return { start: startIdx, end: i };
  }
  return null;
}

describe('STAGE 06 · PHASE 05 — حارس المستويات الثابت (FR-T6-015/S6-N)', () => {
  const rawAgent = src('main', 'services', 'agent', 'zenithAgent.ts');
  const agent = stripComments(rawAgent);

  it('سجل القرارات: INSERT يحمل عمود المستوى حرفياً (سبعة أعمدة بسبعة معاملات)', () => {
    expect(agent).toContain(
      'INSERT INTO agent_decisions (id, command, intent, scope, accepted, level, created_at)',
    );
    const insertBlock = /INSERT INTO agent_decisions[^;]+VALUES \([^)]+\)/s.exec(agent)?.[0] ?? '';
    expect((insertBlock.match(/\?/g) ?? []).length).toBe(7);
    // والقيمة منقّحة (redact) — لا مادة مفاتيح في سطح مسجل (W14-C/م6)
    expect(agent).toContain('redact(ctx.raw)');
  });

  it('بوابة المستوى عند المدخل: اقتراح L0 المصنف + إيقاف L1 + رفض المعلق فوق نافذة مشغولة + استبدال المعلق المسجل', () => {
    // رفض L0 المصنف (سلسلة الملاحظة الحرفية)
    expect(agent).toContain('اقتراح فقط (L0)');
    // إيقاف L1 بانتظار التأكيد
    expect(agent).toContain('بانتظار تأكيدك (L1)');
    // لا معلق فوق أمر جارٍ (W14-A/م1)
    expect(agent).toMatch(/if \(this\.busy\) \{\s*\n\s*return \{ note: 'أمر جارٍ/);
    // استبدال المعلق القديم يسجل قراره (لا صمت استبدال)
    expect(agent).toMatch(/if \(this\.pending\) \{\s*\n\s*this\.recordDecisionSafe\(projectId, this\.pending\.parsed, this\.pending\.ctx, false, this\.pending\.level\);/);
    // تصفير المعلق العابر للمشاريع يسجله في قاعدة صاحبه (W14-A/م3)
    expect(agent).toMatch(/this\.pending && this\.pending\.ctx\.projectId !== projectId/);
    // والتسجيل في مسارات صاحب المعلق بالنسخة الآمنة (W15-A/د — قاعدة ميتة لا تكسر القناة)
    expect(agent.match(/recordDecisionSafe\(/g)?.length).toBeGreaterThanOrEqual(5);
    // viaApproval لا يتخطى L0 (لا **تبدأ** جولة تنفيذ تحت L0 بأي مسار)
    expect(agent).toContain("if (level === 'L0')");
  });

  it('فرامل الطوارئ: stop خارج بوابة المستوى حرفياً — والإيقاف الشامل يلغي المعلق ويحل البوابة بدلالة الإلغاء', () => {
    expect(agent).toContain("parsed.intent !== 'stop' && GATED_INTENTS.has(parsed.intent)");
    // stop: pageGate.abort (لا موافقة متراكبة — W14-E/م4) + إلغاء المعلق (W14-A/م4)
    expect(agent).toContain('this.pageGate?.abort()');
    expect(agent).toMatch(/if \(this\.pending\) \{\s*\n\s*const p = this\.pending;\s*\n\s*this\.pending = null;\s*\n\s*this\.recordDecisionSafe\(p\.ctx\.projectId/);
  });

  it('الأقفال في الحلقات والأفعال: تخطي typeset + رفض bubble-fit/mask-op/region-edit + استثناء المحركين', () => {
    expect(agent).toContain('const lockedRegions = this.lockedRegionIds(db, pageId);');
    expect(agent).toContain('if (b.regionId && lockedRegions.has(b.regionId)) continue;');
    // رفض الأفعال المفردة فوق المقفل (الثلاثة مصنفة بعبارة «مثبتة (locked)»)
    // + فحص كتلة الاحتياط بعبارته (W14-C/م1)
    expect(agent.match(/مثبتة \(locked\)/g)?.length).toBe(3); // bubble-fit + mask-op + region-edit
    expect(agent).toContain('الكتلة الاحتياطية تابعة لمنطقة مثبتة');
    // استثناء المحركين لكتل المقفل (W14-C/م2)
    expect(agent).toContain('[...lockedFR]');
    expect(agent).toContain('[...lockedBF]');
    const engines = stripComments(src('main', 'services', 'editor', 'engineDispatch.ts'));
    expect(engines).toContain('excludeRegionIds: string[] = []');
    expect((engines.match(/!b\.regionId \|\| !excludeRegionIds\.includes\(b\.regionId\)/g) ?? []).length).toBe(2);
  });

  it('المنسق: pageGate محروس بصفحة غير معدومة + فحص إشارة بعدها + رمي الخطاف يُصنّن PageGateError لا بوابة انتظار', () => {
    const orch = stripComments(src('main', 'services', 'pipeline', 'orchestrator.ts'));
    expect(orch).toContain('if (plan.pageGate && pageId !== null) {');
    // الفحص بعد البوابة (لا صفحة بعد إلغاء انتظر عبره المستخدم) — الحارس
    // الtry/catch لرمي الخطاف بينهما مقبول في النمط
    expect(orch).toMatch(/await plan\.pageGate\(pageId, signal\);[\s\S]{0,420}?if \(signal\.aborted\) throw/);
    // رمي الخطاف مصنّف (فخ V03-1 لا يعود من باب البوابة — W14-E/م2)
    expect(orch).toContain("name: 'PageGateError'");
    // استئناف أثناء بوابة واقفة لا يضيع (W14-E/م1): العلم يُصفّر دائماً
    expect(orch).toMatch(/if \(c\) \{\s*\n\s*c\.pauseRequested = false;/);
  });

  it('L9: استدعاءا snapshotLevel حصراً داخل executeCommand وapprove — بحدود أقواس مطابقة لا نوافذ تقريبية', () => {
    const lines = rawAgent.split('\n');
    const callLines: number[] = [];
    lines.forEach((l, i) => {
      if (stripComments(l).includes('this.snapshotLevel(')) callLines.push(i);
    });
    expect(callLines.length).toBe(2); // executeCommand + approve — لا ثالث
    const execRange = methodRange(lines, 'async executeCommand(');
    const approveRange = methodRange(lines, 'async approve():');
    expect(execRange).toBeTruthy();
    expect(approveRange).toBeTruthy();
    for (const ln of callLines) {
      const inExec = execRange !== null && ln >= execRange.start && ln <= execRange.end;
      const inApprove = approveRange !== null && ln >= approveRange.start && ln <= approveRange.end;
      expect(inExec || inApprove, `snapshotLevel عند السطر ${ln + 1} خارج المدخل/approve`).toBe(true);
    }
  });
});
