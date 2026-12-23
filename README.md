# ControlWise — Diagnose the misconception, not just the mistake

ControlWise is an adaptive diagnostic learning tool for **control systems**. Most quiz
apps tell you *that* you were wrong. ControlWise tells you *which mental model* made
you wrong — because every distractor in its question bank is engineered to reveal one
specific, named misconception, such as:

- “Feedback always stabilizes”
- “Stable means no oscillation”
- “Farther-left pole = simply faster”
- “Cancel a bad pole with a zero”
- “More integral action is always better”
- “Gain margin ↔ phase margin swapped”

…across **14 diagnosed misconceptions** in **6 topics**: Feedback Fundamentals,
Stability & Margins, Poles/Zeros & Root Locus, Time-Domain Response, PID Control,
and Frequency Domain.

## Run it (no build, no backend, works offline)

Open `index.html` in any modern browser — that's it. Or serve the folder:

```bash
cd construct-ed-controlwise
python3 -m http.server 8000   # then visit http://localhost:8000
```

No dependencies, no account, no network calls. Progress is stored only in the
browser's `localStorage` (key `controlwise.v1`) and can be reset in the UI.

**Fastest demo:** click **“▶ Watch the 40-second guided demo”** — a scripted sample
learner automatically walks the full loop (wrong answer → named misconception →
adaptive re-weighting → profile → learning path) on the real engine. Or click
**“Load a sample learner”** (same scripted pattern, 5/12 correct) to jump straight
to the full misconception profile, radar chart, and learning path.

- **GitHub:** https://github.com/Yanzr/controlwise
- **Demo video:** YOUTUBE_LINK_TBD (source render: `demo.mp4`, cover: `thumbnail.png`)

## Features

1. **Diagnostic question bank** — 30 questions (5 per topic, difficulty 1–3).
   Each has 1 correct option and 3 distractors, each distractor tagged with the
   misconception it is designed to expose, plus a written explanation.
2. **Adaptive questioning** — a 12-question session. Topic sampling weights adapt
   to your error rate and uncertainty; question difficulty is matched to your
   current mastery estimate. The UI shows the live sampling weight for the topic
   being asked, so the adaptation is transparent, not magic.
3. **Immediate diagnosis** — wrong answers name the misconception you just
   demonstrated and queue its targeted lesson.
4. **Misconception profile** — per-misconception evidence bars (strength,
   confidence, exposures, level: watch / emerging / strong), a topic-mastery
   radar chart, and per-topic mastery bars.
5. **Targeted lesson cards & learning path** — each misconception maps to a lesson
   with three parts: the correct mental model, why the trap feels right, and a
   30-second self-check. The path is ordered by evidence strength; lessons can be
   marked complete.
6. **Interactive simulations (canvas)**
   - *Drag-the-pole lab:* drag a complex pole pair around the s-plane (including
     into the right half-plane) and watch the analytic step response, ζ, ωn,
     overshoot, peak time, and settling time update live.
   - *PID playground:* Kp/Ki/Kd sliders on plant G(s) = 1/(s+1)² (RK4 integration,
     derivative on measurement), with overshoot / steady-state-error readouts and
     a theory check (ess = 1/(1+Kp) for P-only).
7. **Report export** — download a Markdown diagnostic report or a JSON data export.
8. **Local persistence** — answers, profile, and completed lessons survive reloads.

## How the diagnosis works

All logic lives in `engine.js` as pure functions (no DOM), shared verbatim
between the browser UI and the Node test suite.

- **Exposure & hits.** Answering a question *exposes* every misconception offered
  among its options (you considered and accepted/rejected each idea) and *hits*
  the one you chose if wrong. Rejecting a misconception later therefore dilutes
  its strength — the profile is evidence-based, not a one-strike label.
- **Misconception score.**
  `strength = (hits + 0.5) / (exposures + 1)` (smoothed hit rate),
  `confidence = exposures / (exposures + 2)`,
  `score = strength × (0.4 + 0.6 × confidence)`.
  Levels: `strong` > 0.50, `emerging` > 0.32, `watch` = any hit.
- **Topic mastery.** Laplace-smoothed accuracy `(correct + 1) / (attempts + 2)`.
- **Adaptive weights.** `weight = 0.25 + 4 × smoothedErrorRate² + 0.6 × uncertainty`,
  where `uncertainty = 1/√(attempts+1)`. Weak topics are sampled much more,
  mastered topics are deprioritized but never excluded, and unseen topics keep an
  exploration bonus. A session-coverage damping term divides a topic's score by
  `1 + 0.9 × (times sampled this session)`, so adaptation focuses without
  collapsing onto one topic. Within a topic, the question whose difficulty best
  matches `1 + 2 × mastery` is preferred; no repeats within a session.
- **Learning path.** Flagged misconceptions sorted by score, mapped to their
  lessons; completed lessons sink to the end.

## Project structure

```
index.html          UI shell (Diagnose / My Profile / Learn / Simulate)
styles.css      all styling (no framework)
data.js          topics, 14-misconception taxonomy, 30-question bank, lessons
engine.js        pure diagnostic/adaptive/profile/simulation logic (UMD)
app.js           rendering, persistence, canvas charts & simulations
engine.test.js  Node test suite (node:test, zero dependencies)
DEVPOST.md          Devpost submission copy (incl. evaluation plan + AI disclosure)
demo.mp4            ≤3-minute demo video (1920×1080, rendered from real engine data)
thumbnail.png       video cover (1280×720)
VIDEO_SCRIPT.md     ≤3-minute demo video storyboard + narration
```

## Tests

```bash
node --test engine.test.js
# or: npm test
```

21 tests, all passing (Node v24): item-bank integrity (exactly one correct option,
distinct tagged distractors, every misconception offered ≥ 2×), diagnosis tagging
and exposure counting, adaptive weight growth for weak topics, no-repeat session
selection, session-coverage damping (no single-topic collapse), profile
scoring/levels and strength dilution, learning-path ordering, the deterministic
guided-demo script (12 steps, 5 correct / 7 diagnosed, all 6 topics), derived
bank statistics (30/14/6, 90/90 distractors tagged),
simulation math checked against theory (ζ = 0.5 ⇒ 16.3% overshoot; P-only
ess = 0.25; integral action ⇒ ess → 0; excessive Ki ⇒ more overshoot), and
Markdown report export.

## Evaluation plan (summary)

The claim — diagnosing the misconception beats marking the answer wrong — is
tested by a pre-registered 6-week pilot: pre-test → two intervention sessions →
post-test → delayed test, ControlWise vs the same items as a right/wrong quiz,
with per-misconception prevalence change, normalized gain, diagnosis-vs-instructor
agreement (κ), item quality, completion, SUS, and DIF fairness checks, each with
a fixed success threshold. No pilot has run yet; thresholds are targets, not
results. Full protocol: see **DEVPOST.md → Evaluation plan**.

## Design choices & limitations

- **Static/offline by design:** a classroom-friendly tool should run from a USB
  stick or a school intranet with zero setup and zero student-data collection.
- **Honest scope:** 30 hand-authored items cover core undergraduate control
  misconceptions; the bank is data, so adding topics/questions needs no code
  changes. Scores are formative signals, not grades — confidence is shown
  explicitly so a single slip is never presented as a verdict.
- **Next steps:** larger calibrated item bank (IRT), instructor dashboard with
  class-level misconception heatmaps, spaced-repetition re-diagnosis, and more
  simulations (root locus gain sweep, Bode margin explorer).

## AI-use disclosure

This project was built with AI assistance (code generation, item drafting, and
documentation), as encouraged by the ConstructEd rules. The control-theory content
was authored/checked against standard undergraduate material (pole/zero analysis,
margins, PID, steady-state error) and the simulation math is verified by the
automated tests above. See `DEVPOST.md` for the full disclosure.
