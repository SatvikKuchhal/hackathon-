# FieldNote AI — Live 12-Clip Benchmark & Gap Report

- **Endpoint tested:** `https://fieldnote-ai-backend.yashawachar101.workers.dev` (`provider: groq-proxy`, `storage: d1`)
- **Account:** Visitor role (live production D1)
- **Live model outputs (full raw JSON):** [`./model_outputs.json`](./model_outputs.json)
- **Gold standard v2 outputs (full JSON):** [`./gold_outputs.json`](./gold_outputs.json)
- **Benchmark runner:** [`./run_benchmark.py`](./run_benchmark.py)
- **Result:** **12/12 succeeded** (HTTP 200), latency **2.59s – 11.56s** (avg **6.3s**).

---

## 1. Scorecard Summary

| Metric | Live Model Score | Notes |
| :--- | :---: | :--- |
| **HTTP Success Rate** | **12 / 12 (100%)** | Zero crashes or timeouts |
| **`role` Auto-Classification** | **4 / 12 (33%)** | `clip_02, 06, 10` missed `insurance`; `clip_07, 08, 09, 11, 12` missed `fmcg` (defaulted to `general`) |
| **`transcript` Populated & Clean** | **9 / 12 (75%)** | `clip_05` & `clip_11` empty `""`; `clip_06` leaked prompt placeholder text |
| **`speaker_mode` Accurate** | **2 / 12 (17%)** | Hardcoded `"diarized"` on **all 12 clips** (even 9 solo clips + 1 music clip) |
| **`client_name` Exact / Reasonable** | **10 / 12 (83%)** | `clip_02` wrote `"Patel Cold Store"` instead of `"Patidar Cold Store"`; `clip_08` wrote `"Gupta Ji"` instead of `"Gupta Kirana Store"` |
| **`due_date` Exact Match** | **9 / 12 (75%)** | `clip_09` chose `2026-12-28` (delivery) vs `2026-12-20` (manager check); `clip_11` hallucinated `2026-12-27` |
| **`sentiment` Match** | **9 / 12 (75%)** | `clip_02` & `clip_06` rated `neutral` instead of `negative`; `clip_10` rated `neutral` vs `positive` |
| **`confidence_flags` Fired Properly** | **2 / 12 (17%)** | Returned `[]` on **9 clips**, including `clip_05` (missing payment amount!) & `clip_06` (compliance fraud!) |
| **`follow_up_message_hi_en` Truly Hinglish** | **6 / 11 (55%)** | `clip_04, 07, 08` duplicated English identically into Hinglish field; `clip_01` generated follow-up on music |
| **`duration_seconds` Populated** | **0 / 12 (0%)** | `null` on all 12 clips |

---

## 2. High-Severity Bugs & Hallucinations Caught

1. **Transcript-to-Guardrail Pipeline Break (`clip_05`, `clip_06`, `clip_11`)**
   - `clip_05` returned `transcript: ""` and `clip_11` returned `transcript: ""` while `speaker_turns` had the full text.
   - `clip_06` returned the literal prompt string: `"[Audio attached — transcribe accurately in Hinglish and separate Visitor vs Host voices]"`.
   - **Impact:** Deterministic guardrails in `worker.js` run on `transcript`, so `clip_05` silently missed `"Payment/bill mentioned without an exact amount"`.
   - **Fix:** If `transcript` is empty or starts with `"[Audio attached"`, auto-reconstruct `transcript` by joining `speaker_turns.map(t => t.text).join("\n")` **before** running guardrails.

2. **Dangerous Meaning-Flip Errors**
   - **`clip_02` (Patidar Cold Store):** Summary hallucinated that the short circuit was *"caused by traffic noise/congestion issues"* (confused background traffic noise with the fire/short-circuit cause). Also named client **`Patel Cold Store`** when the transcript itself says **`Patidar cold store`**.
   - **`clip_08` (Gupta Kirana Store):** Misheard `"raise karwa dunga"` as **`"erase karwa dunga"`**, turning a promise to issue a Rs 4,500 credit note into **`"Erase/adjust credit note worth 4500 rupees"`** (exact opposite).
   - **`clip_06` (Kothari Textiles):** Missed the **fraud/compliance red flag** (`"report upar neeche bhi karwa sakte hain"`), missed the **two-staff CCTV tampering suspicion**, flipped `Visitor`/`Host` speaker labels mid-call, and rated the visit **`neutral`** despite severe mental stress & fire loss.

3. **Prompt/Model `role` Collapse (8/12 defaulted to `general`)**
   - When `role_hint` is not supplied by the user, the model overwhelmingly outputs `"general"` even for textbook FMCG (`carton`, `kirana`, `credit note`, `bulk order`) and insurance (`claim #4821`, `underwriting`, `fire brigade report`, `FIR`).
   - **Fix:** Strengthen `SYSTEM_PROMPT` with explicit role classification keywords + add a deterministic keyword fallback in `normalizeVisit` when `role === "general"`.

4. **Hardcoded `speaker_mode: "diarized"`**
   - Even single-speaker debriefs and the Punjabi music clip report `speaker_mode: "diarized"`.
   - **Fix:** Recompute `speaker_mode` from distinct `speaker` values inside `speaker_turns` (`<=1` distinct speaker → `"single"`).

5. **Date Hallucination & Promise Direction Swap**
   - **`clip_11`:** Hallucinated `due_date: "2026-12-27"` when the audio only said *"next week when the vehicle leaves"* (no specific weekday or date). Also put `"Send pending payment and order next week"` inside `host_promises`.
   - **`clip_10`:** Put `"Workshop will share final repair estimate once ready"` inside `visitor_promises` instead of `host_promises`.

6. **Duplicate & Missing Flags**
   - **`clip_11`:** Emitted both `"Client name not mentioned in transcript"` (LLM) and `"Client name not clearly heard"` (guardrail). Deduplicate semantically.
   - **`clip_04, 07, 08`:** `follow_up_message_hi_en` is word-for-word identical to `follow_up_message_en`.
   - **`clip_01` (music):** Should set `has_visit_content: false` and leave both follow-up messages `""`.

7. **Cross-Entity Fuzzy Naming**
   - `clip_08` saved as `"Gupta Ji"` (`host_key: "gupta-ji"`) while `clip_12` saved as `"Gupta Kirana Mart"` (`host_key: "gupta-kirana-mart"`). Also noticed `clip_06` triggered `previous_visit_context.is_revisit: true` from an earlier test run in D1.

---

## 3. Clip-by-Clip Diff Table

| ID | Gold Role → Model | Gold Client → Model | Gold Sent → Model | Gold Due → Model | Key Specific Gap |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `clip_01` | `general` → `general` | `null` → `null` | `neutral` → `neutral` | `null` → `null` | Abstained cleanly; still generated follow-up msg & `mode=diarized` |
| `clip_02` | `insurance` → **`general`** | Patidar → **Patel** | `negative` → **`neutral`** | `2026-12-24` → `2026-12-24` | Hallucinated "caused by traffic noise"; 0 flags |
| `clip_03` | `pharma` → `pharma` | Dr. Rajeev Kulkarni | `neutral` → `neutral` | `2026-12-25` → `2026-12-25` | Nailed all 3 self-corrections; minor follow-up wording |
| `clip_04` | `pharma` → `pharma` | Dr. Ananya Deshmukh | `positive` → `positive` | `2026-12-22` → `2026-12-22` | Hinglish follow-up identical to English; `order_items: []` |
| `clip_05` | `fmcg` → `fmcg` | Sharma General Store | `positive` → `positive` | `2026-12-21` → `2026-12-21` | **`transcript: ""`** broke missing-amount guardrail (`flags: []`) |
| `clip_06` | `insurance` → **`general`** | Kothari Textiles | `negative` → **`neutral`** | `2026-12-24` → `2026-12-24` | Prompt placeholder in `transcript`; **missed fraud remark & staff tampering**; speaker labels swapped |
| `clip_07` | `fmcg` → **`general`** | Metro Cash & Carry | `positive` → `positive` | `2026-12-22` → `2026-12-22` | `"5 packets"` guessed as `"5 packets each"`; `"realized performa"`; EN=Hinglish msg |
| `clip_08` | `fmcg` → **`general`** | Gupta Kirana Store → **Gupta Ji** | `negative` → `negative` | `2026-12-21` → `2026-12-21` | **`"erase"` vs `"raise"` credit note**; missed churn urgency field; EN=Hinglish msg |
| `clip_09` | `fmcg` → **`general`** | Aggarwal Ji | `neutral` → `neutral` | `2026-12-20` → `2026-12-28` | **PERFECT 6-turn duo diarization** & financial extraction; `role=general` |
| `clip_10` | `insurance` → **`general`** | Rajesh Verma | `positive` → `neutral` | `null` → `null` | Claim `#4821` & missing docs; workshop promise under `visitor_promises` |
| `clip_11` | `fmcg` → **`general`** | `null` → `null` | `neutral` → `neutral` | `null` → **`2026-12-27`** | **`transcript: ""`**; hallucinated due date; follow-up written as internal note |
| `clip_12` | `fmcg` → **`general`** | Gupta Kiran Mart → Gupta Kirana Mart | `negative` → `negative` | `2026-12-21` → `2026-12-21` | Got `"raise"` right here; `role=general`, `order_items: []`, 0 flags |

---

## 4. What Worked Really Well
- **Self-correction resolution (`clip_03`):** Ignored `10 boxes` and `Wednesday`, kept final `15 boxes` and `2026-12-25`.
- **Two-speaker diarization (`clip_09`):** Clean 6-turn Visitor/Host split with exact numbers (`Rs 18,000`, `25 cartons`, `12 boxes`, `4%` vs `2%`).
- **Date anchoring:** Accurate ISO date conversion across 9/10 explicitly dated clips.
- **Noise abstention (`clip_01`):** Did not hallucinate a fake visit on the Punjabi song.
- **Host memory (`clip_06`):** Automatically linked `is_revisit: true, visit_number: 2` from D1.
