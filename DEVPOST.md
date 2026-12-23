# Devpost Submission — ControlWise

> Paste-ready copy for the ConstructEd Devpost entry. The only required field is the
> project description; sections below map to the standard Devpost fields.

## Project name

**ControlWise**

## Links

- **GitHub:** https://github.com/Yanzr/controlwise
- **Demo video (≤ 3 min):** YOUTUBE_LINK_TBD
- **Try it:** open `index.html` from the repo — static, offline, no install.

## Tagline

Diagnose the misconception, not just the mistake — an adaptive diagnostic that finds
*which mental model* is breaking your control-systems answers, then fixes it.

## Inspiration

As a control engineering master's student, I kept seeing the same pattern in myself
and my classmates: wrong answers weren't random. They came from a small set of
persistent, nameable misconceptions — "feedback always stabilizes," "stable means no
oscillation," "a farther-left pole is simply faster," "just cancel the bad pole with
a zero." A normal quiz app marks those answers wrong and moves on. The misconception
survives, and it produces the *next* wrong answer too.

ControlWise is built on a simple idea from diagnostic assessment: **make every
distractor mean something.** If each wrong option is engineered to embody one
specific misconception, then a wrong answer is no longer just a lost point — it's a
diagnosis.

## What it does

ControlWise is a fully static, offline-capable web app for learning control systems:

- **Diagnostic question bank** — 30 questions across 6 topics (Feedback
  Fundamentals, Stability & Margins, Poles/Zeros & Root Locus, Time-Domain
  Response, PID Control, Frequency Domain). Every question has one correct option
  and three distractors, each tagged with one of **14 named misconceptions** it is
  designed to expose, with a written explanation for every option.
- **Adaptive 12-question sessions** — topic sampling weights adapt to your error
  rate and uncertainty (weak topics get sampled much more; unseen topics keep an
  exploration bonus), question difficulty is matched to your current mastery
  estimate, and a session-coverage damping term stops adaptation from collapsing
  onto a single topic (all 6 topics are sampled, weak ones more). The UI displays
  the live sampling weight, so adaptation is transparent, not magic.
- **Immediate diagnosis** — a wrong answer names the misconception you just
  demonstrated (e.g. "Gain margin ↔ phase margin swapped") and queues its lesson.
- **Misconception profile** — evidence bars per misconception (strength, confidence,
  exposures, and a watch/emerging/strong level), a topic-mastery radar chart, and
  per-topic mastery bars. Because answering *exposes* every misconception offered in
  an item, rejecting a misconception later dilutes its score — the profile reflects
  accumulated evidence, not one-strike labels.
- **Targeted lessons & learning path** — each misconception maps to a lesson card:
  the correct mental model, why the trap feels right, and a 30-second self-check.
  Your path is ordered by evidence strength, and lessons can be marked complete.
- **Interactive simulations** — drag a complex pole pair around the s-plane
  (including into the unstable right half-plane) and watch the step response, damping
  ratio, overshoot, and settling time update live; plus a PID playground (RK4
  integration) where you can feel why excessive integral action overshoots and why
  derivative action never removes steady-state error.
- **Persistence & export** — progress is saved in `localStorage`; export a Markdown
  diagnostic report or JSON data with one click. No account, no backend, no tracking.

Judges in a hurry: click **"▶ Watch the 40-second guided demo"** — a scripted
sample learner automatically walks the full loop (wrong answer → named
misconception → adaptive re-weighting → profile → learning path) using the real
engine, no clicking required. Or click **"Load a sample learner"** to jump
straight to the resulting profile.

## How we built it

Pure HTML/CSS/JavaScript — no build step, no framework, no dependencies — so it runs
offline from a single folder (classroom- and USB-stick-friendly). The architecture
separates concerns cleanly:

- `data.js` — the misconception taxonomy, question bank, and lessons (pure data;
  extending the bank needs no code changes).
- `engine.js` — all diagnostic logic as pure functions: exposure/hit accounting,
  smoothed strength/confidence scoring, Laplace-smoothed mastery, adaptive topic
  weights (`0.25 + 4·errorRate² + 0.6·uncertainty`), difficulty-matched selection,
  learning-path ordering, analytic 2nd-order step response, RK4 PID simulation, and
  report generation. It uses a UMD export so the *exact code the UI runs* is what
  the tests exercise.
- `app.js` — rendering, canvas radar/bar charts, draggable-pole and PID
  simulations, `localStorage` persistence, and file export.

Correctness is guarded by **21 automated tests** (`node --test engine.test.js`,
zero dependencies): item-bank integrity, diagnosis tagging, adaptive behavior,
profile scoring, session-coverage (no single-topic collapse), the deterministic
guided-demo script, and simulation math verified against theory (ζ = 0.5 ⇒ 16.3%
overshoot; P-only control ⇒ steady-state error 0.25; adding integral action ⇒ error
→ 0). The demo video's charts are plotted from the same engine output, not mocked.

## Evaluation plan — how we will know it works

ControlWise makes a falsifiable claim: **diagnosing the misconception beats
marking the answer wrong.** No pilot has been run yet — the numbers below are
pre-registered targets and thresholds, not results. The plan is deliberately
runnable by one instructor with two class sections and zero budget, because the
app is offline and exports its own data (JSON/Markdown) for analysis.

### Research questions

1. **Learning:** Do students who get misconception-level diagnosis + targeted
   lessons shed targeted misconceptions faster — and keep them shed — than
   students who answer the same questions with right/wrong feedback only?
2. **Diagnostic validity:** Does ControlWise's misconception profile agree with
   what an instructor hears in a think-aloud interview?
3. **Usability & equity:** Can every student complete a session unaided, and do
   items behave fairly across subgroups?

### Design

- **Participants:** two sections of an undergraduate control-systems course
  (target n ≈ 40–60 per arm; a pilot, powered to detect a large effect and to
  estimate variance for a follow-up study).
- **Arms:** (A) ControlWise diagnosis + learning path + labs; (B) active control —
  the identical 30-item bank as a conventional quiz with correct/incorrect
  feedback and the same total time on task. Same instructor, same lectures.
- **Timeline (6 weeks):** Week 0 pre-test (parallel form A, misconception-tagged)
  → Weeks 1–2 intervention (two 12-question sessions + assigned lesson cards) →
  Week 3 post-test (parallel form B) → Week 6 delayed test (form A reshuffled)
  to measure retention, not just immediate gain.
- **Qualitative strand:** 8–10 students per arm think aloud on 6 items;
  two instructors independently code the misconception behind each wrong answer,
  blind to arm and to ControlWise's diagnosis.

### Metrics and pre-registered success thresholds

| Metric | How measured | Success bar |
|---|---|---|
| Targeted-misconception prevalence | % of students choosing each tagged distractor, pre vs post vs delayed | ≥ 30% relative reduction in Arm A, retained at delayed test; larger than Arm B |
| Normalized learning gain | (post − pre) / (max − pre) on tagged items | Arm A gain exceeds Arm B by ≥ 0.15 |
| Diagnostic agreement | Cohen's κ, ControlWise profile vs blind instructor coding | κ ≥ 0.6 (substantial agreement) |
| Item quality | Difficulty (p-value), point-biserial discrimination per item/distractor | Flag items with discrimination < 0.15 or a distractor chosen by < 5% for revision |
| Engagement | Session completion, time-on-task, lessons marked complete (exported JSON) | ≥ 80% complete both sessions |
| Usability | System Usability Scale (SUS) + 3 open questions | SUS ≥ 75 |
| Fairness | Differential item functioning (Mantel–Haenszel) across available subgroups | No item with large DIF left unrevised |

### Analysis plan

Per-misconception prevalence compared with McNemar tests (paired pre/post) and
between-arm χ² / logistic regression with pre-test score as covariate; gains
compared by ANCOVA; effect sizes (Cohen's h / d) reported with 95% CIs, not
p-values alone. Think-aloud coding disagreements are adjudicated and fed back
into distractor wording. All thresholds above are fixed before data collection;
missing them triggers item-bank revision, not threshold revision.

### Ethics, privacy, and risks

Participation is voluntary and ungraded; the app stores data only in the
student's browser and exports are shared by the student, so no personal data
leaves the device by default. Known risks: (1) 30 hand-authored items may
under-sample some misconceptions — mitigated by the ≥ 2 exposures-per-misconception
rule and item-quality flags; (2) section-level assignment can confound instructor
effects — mitigated by same instructor and pre-test covariate; (3) novelty
effects — mitigated by the active-control arm using the same questions on screen.
If the pilot clears its bars, the next step is an IRT-calibrated larger bank and
a randomized within-course trial; if it misses, the misconception taxonomy and
distractors — the actual hypothesis — get redesigned first.

## Challenges we ran into

- **Writing distractors that diagnose, not just distract.** Each wrong option had to
  be the answer a student *with that specific misconception* would confidently pick,
  while remaining clearly wrong to a student without it — and each misconception
  needed to appear in at least two items so the profile has real evidence.
- **Fair scoring.** A single slip shouldn't brand a learner. We use smoothed hit
  rates, exposure-based confidence, and strength dilution when a misconception is
  later rejected, and we show confidence explicitly in the UI.
- **Adaptation without collapse.** Pure exploitation would drill one weak topic and
  never check the rest; the uncertainty term keeps exploration alive while the
  quadratic error term still focuses effort where it's needed.

## Accomplishments that we're proud of

- A complete diagnose → profile → prescribe → practice loop in a single static page,
  with real adaptive logic and real simulation math — not a mockup.
- The transparent "adaptive focus" weights and the drag-the-pole lab, which make the
  system's reasoning and the underlying control theory visible instead of magical.
- Test-verified numerics: the simulations students learn from are checked against
  analytic control-theory results.

## What we learned

Designing the misconception taxonomy first — before any UI — changed everything:
questions, scoring, lessons, and even the simulations all fell out of the list of 14
mental models. We also learned that honest uncertainty display (confidence next to
every score) makes a diagnostic feel trustworthy rather than judgmental.

## What's next for ControlWise

- Run the pilot evaluation above; publish the item-level results either way.
- A larger, calibrated item bank (IRT-based difficulty/discrimination) and more
  topics (state-space, digital control, robustness).
- An instructor view: class-level misconception heatmaps showing which mental models
  to reteach before the exam.
- Spaced-repetition re-diagnosis to verify a misconception is actually gone.
- More labs: root-locus gain sweep and a Bode margin explorer.

## Built with

HTML, CSS, JavaScript (vanilla), Canvas 2D, `localStorage`, Node.js built-in test
runner. No external libraries or services.

## Try it

Code: https://github.com/Yanzr/controlwise · Demo video: YOUTUBE_LINK_TBD

Open `index.html` in a browser (works offline), or serve the folder with any static
file server, e.g. `python3 -m http.server 8000`. Click **"▶ Watch the 40-second
guided demo"** for a hands-free tour, **"Load a sample learner"** for the instant
profile, or start your own 12-question diagnosis.

## AI-use disclosure

As permitted and encouraged by the ConstructEd rules, this project was built with AI
assistance. An AI assistant helped generate the application code (diagnostic engine,
UI, simulations), draft the question bank and lesson text, write the automated
tests, draft this submission copy and the demo video script, and render the
demo video frames (plotted from the engine's real output). The project concept,
misconception taxonomy selection, and control-theory content were directed and
reviewed by the human author, a control engineering master's student; simulation
results are verified against analytic theory by the included test suite. No
third-party code, datasets, or copyrighted text were used, and the app collects no
user data.
