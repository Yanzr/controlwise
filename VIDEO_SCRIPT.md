# ControlWise — Demo Video Script (≤ 3 minutes)

**Format:** screen recording of the live app (open `index.html`, full-screen browser,
1280×720 or higher) with voice-over. Total narration ≈ 370 words ≈ 2:30 at a natural
150 wpm, leaving room for pauses and clicks. Record the "Load a sample learner" path
first as a safety take; the script below uses a live diagnosis for authenticity, with
the sample learner as the profile reveal.

| Time | On screen (action) | Narration (English, verbatim) |
|---|---|---|
| 0:00–0:18 | Title / Diagnose view. Slow scroll over hero and topic cards. | "This is ControlWise. Most quiz apps tell you that you were wrong. ControlWise tells you *which mental model* made you wrong — because in control systems, wrong answers are rarely random. They come from specific, nameable misconceptions." |
| 0:18–0:40 | Click **Start / continue diagnosis**. Answer the first question *wrong on purpose* (choose "negative feedback always stabilizes"). Hold on the red feedback card. | "Every distractor here is engineered to reveal one misconception. I just claimed feedback always stabilizes — so instead of just marking me wrong, ControlWise names the misconception and queues a targeted lesson for it." |
| 0:40–1:05 | Answer 2–3 more questions quickly (mix of right and wrong). Point cursor at the "Adaptive engine" note and progress bar. | "The session adapts as I go. Topics where I keep erring get sampled more heavily, difficulty tracks my mastery estimate, and the app shows its reasoning — this topic's sampling weight, right here. Twelve questions, about three minutes." |
| 1:05–1:35 | Click **Load a sample learner** (or finish session) → **My Profile**. Hover over misconception bars, then the radar chart. | "Here's the payoff: a misconception profile. Each bar is evidence — how often I chose that misconception when it was offered, and how confident the diagnosis is. Rejecting a misconception later dilutes its score, so one slip never brands you. The radar shows mastery across all six topics." |
| 1:35–2:00 | **Learn** tab. Scroll the learning path; open one lesson card; click **Mark complete**. | "The profile becomes a learning path, ordered by evidence. Each lesson attacks one mental model: the correct idea, why the trap feels right, and a thirty-second self-check. No generic 'review chapter four' — just the exact idea that's broken." |
| 2:00–2:35 | **Simulate** tab. Drag the pole pair: lightly damped → ζ≈0.7 → into the right half-plane. Then PID playground: click "Ki too high", then "Balanced PID". | "And because control is something you should *feel*, there's a lab. Drag the poles and watch overshoot and settling time respond live — push them into the right half-plane and the system goes unstable. In the PID playground, crank the integral gain and watch overshoot explode. The math is real, and it's verified by automated tests." |
| 2:35–2:55 | Back to **My Profile**; click **Export report (.md)**; end on hero. | "Progress saves locally, reports export in one click, and everything runs offline with no account and no tracking. ControlWise: diagnose the misconception, not just the mistake. Thank you." |

## Production notes

- **Pre-record setup:** reset progress first (Reset progress button) so the diagnosis
  starts clean; pre-position the mouse; disable notifications; zoom browser to ~110%
  for readability.
- **Wrong-answer choice:** whichever first question appears, deliberately pick a
  distractor so the diagnosis card shows; the narration line works for any
  misconception if you swap in its name.
- **Fallback:** if live answering runs long, cut straight from 0:40 to "Load a sample
  learner" — it runs the real engine and lands on the same profile.
- **Captions:** burn in subtitles from the narration column; keep the misconception
  names on screen for at least 2 seconds each.
- **Music:** optional, low-volume instrumental under narration; duck during the
  simulation segment.
