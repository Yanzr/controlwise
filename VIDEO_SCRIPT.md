# ControlWise — Demo Video (2:14, rendered)

**Deliverables:** `demo.mp4` (1920×1080, H.264, 15 fps, 134 s, AAC background
music) and `thumbnail.png` (1280×720). Upload target: YouTube (link placeholder
`YOUTUBE_LINK_TBD` in DEVPOST.md / README.md until uploaded).

**How it was made (no screen recording, no TTS):** every chart and number in the
video is plotted from the real engine — the deterministic sample-learner script
(`Engine.demoScript`, the same one behind the in-app guided demo and the tests)
was run under Node, and its answers, misconception profile, topic-mastery radar,
adaptive sampling weights, learning path, pole-sweep step responses, and PID
curves were exported and rendered frame-by-frame (PIL) into ffmpeg, with large
burned-in English subtitles and a synthesized ambient pad. The two-student
opening card is labelled "illustrative pair"; everything about Maya, the sample
learner, is actual engine output (5/12 correct, 4 misconceptions flagged).

## Storyboard (matches demo.mp4)

| Time | Scene | On-screen subtitle |
|---|---|---|
| 0:00–0:09 | Title, logo step-response draw-on, data badges (30 questions / 14 misconceptions / 6 topics / 90/90 distractors tagged) | "ControlWise — diagnose the misconception, not just the mistake." |
| 0:09–0:23 | The problem: Maya vs Jonas, both 5/12, different hidden misconceptions | "Two students, same score — completely different problems. A score can't tell you what to fix. A wrong answer can." |
| 0:23–0:39 | The idea: a real bank item, each distractor tagged with the misconception it diagnoses | "Every distractor is engineered to reveal one named misconception — 90 of 90 distractors are tagged." |
| 0:39–0:47 | Live diagnosis Q1 (Feedback): Maya's wrong pick → "Feedback always stabilizes", lesson queued | "Maya answers — and gets diagnosed, not just marked wrong." |
| 0:47–0:55 | Live diagnosis Q2 (Stability): gain/phase-margin swap named | "Gain margin or phase margin? The distractor she chose names the swap." |
| 0:55–1:04 | Adaptive engine: 12-answer montage, topic sampling weights morph (Stability 26%, Feedback 19%, …) | "Each answer re-weights sampling toward her weak topics — while all six topics stay in play." |
| 1:04–1:22 | Misconception profile: real radar (Feedback 40%, Stability 25%, …) + evidence bars (48% / 45% / 40% / 30%, strength + confidence) | "Strength plus confidence, per misconception — evidence, not a one-strike label." |
| 1:22–1:36 | Learning path (4 steps by evidence) + lesson card: correct model / why the trap feels right / 30-second self-check | "Ordered by evidence: the correct idea, why the trap feels right, and a 30-second self-check." |
| 1:36–1:45 | Drag-the-pole lab: pole pair sweeps lightly damped → ζ≈0.7 → right half-plane, step response live | "Stable does not mean non-oscillatory — drag the poles and watch overshoot and stability respond live." |
| 1:45–1:54 | PID playground: P-only (ess 0.25) vs balanced PID (ess ≈ 0) vs Ki too high (72% overshoot) | "P-only leaves steady-state error; integral action removes it — until Ki goes too far. Real math, test-verified." |
| 1:54–2:05 | Evaluation plan: Week 0 pre-test → Weeks 1–2 intervention → Week 3 post-test → Week 6 delayed; success bars (≥30% prevalence drop, κ ≥ 0.6, ≥80% completion) | "Fixed success bars, set before data collection. If we miss, the item bank gets revised — not the thresholds." |
| 2:05–2:14 | Close: logo, tagline, badges, github.com/Yanzr/controlwise | "Thank you — ControlWise: offline, no account, no tracking." |

## Notes

- Subtitles are burned in (no voice-over), so the video works muted — the
  default way judges watch.
- If a voice-over is recorded later, the subtitle column is the narration script
  (≈ 300 words, fits 2:14 at a calm pace with the on-screen text as support).
- AI disclosure: frames, subtitles, and background music were AI-generated;
  all data shown comes from the project's own tested engine. See DEVPOST.md.
