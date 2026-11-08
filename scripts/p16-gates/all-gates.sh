#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# P16-E06 · all-gates.sh — المشغّل الواحد لكل بوابات المرحلة 16 (الجراحة المركزية)
#
# يشغّل الأدوات الست بالترتيب المرجعي (شهادات التجميد أولاً ثم البوابة القاطعة
# ثم الحتمية) ويطبع الجدول الختامي. يُستدعى من جذر الشجرة:
#   bash scripts/p16-gates/all-gates.sh          (أو: ./scripts/p16-gates/all-gates.sh)
# الخرج: جدول ختامي + EXIT=0 إذا وفقط إذا كل البوابات OK.
# ═══════════════════════════════════════════════════════════════════════════
set -u
set -o pipefail

cd "$(dirname "$0")/../.."   # جذر الشجرة دائماً، أيّ كان cwd الاستدعاء

GATES=(
  "frozen.ts|FROZEN-OK|FROZEN-FAIL"
  "deps-ok.ts|DEPS-OK|DEPS-FAIL"
  "channels-ok.ts|CHANNELS-OK|CHANNELS-FAIL"
  "agent-ok.ts|AGENT-OK|AGENT-FAIL"
  "v8-shift.ts|V8-ZERO-SHIFT-OK|V8-ZERO-SHIFT-FAIL"
  "determinism.ts|DETERMINISM-OK|DETERMINISM-FAIL"
)

declare -a ROWS=()
declare -a CODES=()
FAILS=0
TSX="${TSX:-npx tsx}"

for entry in "${GATES[@]}"; do
  script="${entry%%|*}"; rest="${entry#*|}"
  ok_token="${rest%%|*}"; fail_token="${rest#*|}"
  name="${script%.ts}"
  echo "════════════════════════════════════════════════════════════════════"
  echo "▶ بوابة ${name}"
  echo "════════════════════════════════════════════════════════════════════"
  out="$($TSX "scripts/p16-gates/${script}" 2>&1)"; code=$?
  echo "$out"
  if [ $code -eq 0 ]; then
    ROWS+=("✓ ${name}|OK|${ok_token}")
    CODES+=(0)
  else
    ROWS+=("✗ ${name}|FAIL|${fail_token}")
    CODES+=(1)
    FAILS=$((FAILS + 1))
  fi
  echo
done

echo "════════════════════════════════════════════════════════════════════════════"
echo "الجدول الختامي — بوابات المرحلة 16 (P16-E06)"
echo "════════════════════════════════════════════════════════════════════════════"
printf "%-22s %-6s %s\n" "البوابة" "الحكم" "الرمز"
printf "%-22s %-6s %s\n" "──────────────────────" "──────" "────────────────────────────────"
for row in "${ROWS[@]}"; do
  gate="${row%%|*}"; rest="${row#*|}"
  verdict="${rest%%|*}"; token="${rest#*|}"
  printf "%-22s %-6s %s\n" "$gate" "$verdict" "$token"
done
echo "────────────────────────────────────────────────────────────────────────────"
if [ $FAILS -eq 0 ]; then
  echo "الحكم الختامي: ALL-GATES-OK — 6/6 (الشجرة جاهزة لمواصلة بروتوكول الهبوط)"
  exit 0
else
  echo "الحكم الختامي: ALL-GATES-FAIL — ${FAILS} بوابة فاشلة من 6 (NO-GO — حلّل قبل الدمج)"
  exit 1
fi
