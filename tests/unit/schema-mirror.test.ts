// اختبار مرآة المخطط: schema.ts (المصدر) == schema.sql (الوثيقة) — لا انحراف (PHASE 14)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROJECT_SCHEMA } from '@main/db/schema';

describe('schema mirror', () => {
  it('schema.sql مطابق تماماً لسلسلة PROJECT_SCHEMA في schema.ts', () => {
    const sql = readFileSync(join(process.cwd(), 'src', 'main', 'db', 'schema.sql'), 'utf8');
    const expected = PROJECT_SCHEMA.trim();
    const actual = sql.trim();
    expect(actual).toBe(expected);
  });
});
