# PRE-LAYER-3 — PHASE 14: Other Cloud AI Providers Audit
**Status: PASSED (14-provider Capability Matrix delivered; Phase-20 roadmap committed)** | Agents: P14-01 … P14-10 | Honesty: VERIFIED vs KNOWLEDGE-BASED rows strictly labeled; ZERO real-API calls (user rule: no paid tests without key+consent+budget)

## الملخص التنفيذي
بُنيت **مصفوفة قدرات المزودين الكاملة** (14 مزوداً بعمومات: Endpoint/Auth/Text-in/Image-in/Image-OUT/OCR/Vision/Structured/Streaming/Limits/Pricing/Privacy/Fallback/حالة المحول/حالة الاختبار) مع تمييز صارم بين الحقائق الموثقة والمعرفة العامة. الخريطة المرتبة للمرحلة 20: **(1) أصلح openai-compat أولاً** (4-6 أيام — لا معنى لمزود جديد فوق بروتوكول يرمي الـ usage ويقبل نصوصاً فارغة)، **(2) محول OpenRouter** (6-10 أيام — تكامل واحد = 452 نموذجاً + catalog + fallback أصلي)، **(3) OpenAI images/edits** للـ inpainting (الفجوة الصلبة الوحيدة — multipart مجرّب بنجاح في الـ Sandbox بدون أي dependency جديدة!)، **(4) Presets إعدادية فقط** (DeepSeek). مرفوضات موثقة الأسباب: DeepL (**لا يدعم العربية إطلاقاً**)، خدمات MT (بلا سياق — contextEngine أهم)، Anthropic native (متاح عبر OpenRouter)، Gemini native (يطابق مسار compat)، Stability/Replicate (تعقيد async). اكتُشف عيب HIGH جديد: **واجهة الإعدادات لا تسمح بإدخال baseUrl/model إطلاقاً** — لا يمكن للمستخدم إضافة أي مزود!

## 1. The Provider Capability Matrix (P14-08 — the user-required deliverable)
Full 14-row matrix committed at `ballons/../phase-14/PROVIDER_CAPABILITY_MATRIX.md` (verbatim from P14-08; legend: ✅ VERIFIED · KB knowledge-based · ⚠ uncertain · ❌ absent · MT mock-tested · SO spec-only · UT untested). Key rows: Zenith mock (EXISTS/MT) · OpenAI chat (EXISTS/MT — protocol gaps PL3-151/152/154/156) · **OpenRouter (SPEC-READY; 452 models live-verified: 407 translation / 282 vision / 12 image-out)** · OpenAI images/edits (SPEC-READY, multipart verified feasible) · Anthropic (spec, KB) · Gemini native (spec, partially verified) · DeepSeek (works via IPC today, **UI-blocked**) · Mistral/xAI (proposed) · Stability/Replicate-fal (proposed, async) · **DeepL (REJECTED — no Arabic support at all)** · Google MT (proposed, budget-fallback role) · Azure/Amazon (KB, lowest priority).
**Zero real-API tests anywhere** — every test is mock or spec-level, honestly labeled.

## 2. New Defects
| ID | Sev | Defect |
|---|---|---|
| PL3-158 | HIGH | SettingsPage cannot configure ANY provider: no baseUrl/model input fields (read-only spans); the add-button hardcodes api.openai.com/gpt-4o-mini — DeepSeek/Mistral/xAI unreachable from UI even though they'd work via IPC today |
| PL3-159 | MED | maskToPng alpha semantics INVERTED vs OpenAI (alpha=mask-value vs alpha-0=edit) — mask normalization layer required before any inpaint adapter (internal format spec'd: grayscale 255=repaint + per-adapter converters ALPHA0_EDITS/WHITE_EDITS/NONE) |
| PL3-160 | INFO+ | Specs delivered: OpenAI deltas (json_schema strict; Node-24 native FormData multipart — sandbox-proven, zero new deps), Gemini native (x-goog-api-key header NEVER URL-key; retryDelay in body), Anthropic (deferred — reachable via OpenRouter), provider abstraction upgrade (additive, tsc-verified non-breaking, ~5d; options column + app-DB migration needed), mock matrix requirements (P13-10 oracle), MT deferral rationale (context-free vs contextEngine) |

## 3. Verdicts (user's rule: function-driven only)
- **Dedicated OCR provider: NO for Phase 20** — bubble detection has no cloud-specialized alternative (vision-LLM mandatory regardless; Textract disqualified no-JP/AR; MangaOCR local-only=forbidden; JP→AR translation tolerates OCR noise). Mistral-ocr/Google Vision remain designed-unimplemented kinds for Layer 3 CER-gated evaluation.
- **MT services: DEFERRED to Layer 3** — sentence-by-sentence MT vs contextEngine (glossary+characters+story) is qualitatively wrong for manga; DeepL REJECTED (no Arabic); MT's only sane role = budget-exhausted terminal fallback (infrastructure doesn't exist yet — PL3-151 first).
- **Inpainting priority: OpenAI images/edits first** (mask-native multipart, verified endpoint shape, BT inpaint_llm precedent, ~4d), then OpenRouter image-out (no new account, 12 models), then fal/LaMa. Prerequisite: InpaintRequest{prompt, maskPng} extension + analyzeFlatFill perf fix (6.4s) for the local fast-path gate (~80% of flat manga bubbles = $0).

## 4. Phase-20 Provider Roadmap (P14-10, adversarially argued & committed)
1. **FIX openai-compat** (≈4–6d): usage envelope (PL3-151), empty-text validation (PL3-152), reasoner/finish_reason (PL3-154), testConnection via gateway (PL3-156), pricing table (PL3-048). Every later provider inherits these fixes.
2. **OpenRouter adapter** (≈6–10d): one integration = 452 models + live catalog + native models[]/provider.order fallback + server-reported usage.cost. OpenRouter-before-direct WINS (a direct provider adds zero new function; OpenRouter adds routing/fallback/catalog unobtainable otherwise; margin/uptime/privacy mitigated by 2-layer fallback + badges + allow_fallbacks:false pinning).
3. **OpenAI images/edits kind** (≈5–7d): the only hard capability gap (PL3-121).
4. **Config-only presets** (≈1–2d): DeepSeek + Gemini-compat endpoint presets.
Total ≈16–25 dev-days. REJECTED with reasons: DeepL (no AR, ever), Google/Azure/Amazon MT (context-free), Anthropic-native (OR-reachable, real code for no new function), Gemini-native (overlaps compat), Stability/Replicate (async-poll complexity, unverified mask APIs).

## 5. Live-Smoke Procedure (user's action, documented)
No keys exist in this environment → all adapters ship mock-tested only. User procedure: set key → fixed testConnection → 1-page run under $0.50 cap → verify usage rows populate. (Documented in roadmap for Phase 22 acceptance.)

**GATE: PASSED — proceed to PHASE 15.**
