// اختبار مرآة المخطط: schema.ts (المصدر) == schema.sql (الوثيقة) — لا انحراف (PHASE 14)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJECT_SCHEMA } from '@main/db/schema';

describe('schema mirror', () => {
  it('schema.sql مطابق تماماً لسلسلة PROJECT_SCHEMA في schema.ts', () => {
    const sql = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');
    // L2/P01 fix: تطبيع نهايات الأسطر — git على Windows (autocrlf) يحوّل الملف إلى CRLF
    // فيكسر المقارنة البايتية. المقصود هو تطابق المحتوى لا البايتات.
    const normalize = (s: string): string => s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    const expected = normalize(PROJECT_SCHEMA);
    const actual = normalize(sql);
    expect(actual).toBe(expected);
    // ضمان إضافي: لا انحراف في عدد الجداول أو الأعمدة (تطابق أسطر DDL جوهرياً)
    const ddlLines = (s: string): string[] =>
      normalize(s)
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
    expect(ddlLines(actual)).toEqual(ddlLines(expected));
  });
});
