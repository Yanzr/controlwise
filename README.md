<div align="center">

# 📐 ControlWise

### Predict the motion of a damped system, test the prediction, and explain a new pair of poles.

[![Demo video](https://img.shields.io/badge/▶_Demo_video-YouTube-red?style=for-the-badge&logo=youtube)](https://youtu.be/0_7oqKRqhbw)
[![Devpost](https://img.shields.io/badge/Devpost-ConstructEd_2026-003E54?style=for-the-badge&logo=devpost)](https://devpost.com/software/controlwise)

[![Tests](https://img.shields.io/badge/tests-24%2F24_passing-brightgreen?style=flat-square)](#verification)
[![Zero dependencies](https://img.shields.io/badge/dependencies-zero-blue?style=flat-square)](#quick-start)
[![Offline](https://img.shields.io/badge/runs-offline_in_browser-orange?style=flat-square)](#quick-start)
[![Version](https://img.shields.io/badge/version-2.0.0-purple?style=flat-square)](#roadmap)
[![Stack](https://img.shields.io/badge/stack-HTML_·_CSS_·_JavaScript-informational?style=flat-square)](#project-structure)

<img src="thumbnail.png" alt="ControlWise application view" width="820">

</div>

---

## ✨ Highlights

| Feature | What it does |
|---|---|
| 🔮 **Predict first** | Choose a response shape, rate confidence and pick your reason *before* seeing the experiment |
| 🎚️ **Damping lab** | Drag ζ from 0 to 1.5 while pole plane, mass displacement and step response stay in sync |
| 🔁 **Transfer question** | Explain a *new* pole pair (−2 ± 3j) without the original curve — prediction and reasoning both count |
| 🧭 **Misconception practice** | 30 questions × 6 topics, every distractor tagged to one of 14 named misconceptions |
| 📈 **Evidence profile** | Separates distinct first answers from repeated practice; confidence shown separately |
| 📤 **JSON export** | Download your evidence record to retain across devices |

## 🖼️ Gallery

<div align="center">
<img src="screenshot-predict.png" alt="Prediction view" width="49%">
<img src="screenshot-experiment.png" alt="Damping experiment view" width="49%">
<br>
<sub><b>Left:</b> predict + confidence + reason &nbsp;·&nbsp; <b>Right:</b> ζ experiment with pole plane and step response</sub>
</div>

## 🔄 How it works

```mermaid
flowchart LR
    A["🔮 Predict<br/>shape + confidence + reason"] --> B["🎚️ Experiment<br/>drag ζ 0 → 1.5"]
    B --> C["📍 Pole plane + step response<br/>synchronized replay"]
    C --> D["🔁 Transfer<br/>new poles −2 ± 3j"]
    D --> E["🏅 Evidence tiers<br/>prediction + reasoning"]
    E --> F["🧭 Practice & profile<br/>30 Q · 14 misconceptions"]
    F --> G["📤 JSON evidence export"]
```

The motion lab uses the exact unit step of a second-order system with natural frequency 5 rad/s, evaluating distinct analytical forms for complex, repeated and distinct real poles. The original system has poles −1 ± j√24; the transfer task uses −2 ± 3j. Correctly identifying the second response *and* explaining the role of the real and imaginary parts earns a transfer pass.

## 🚀 Quick start

No installation, no build step, no network:

1. Extract the folder and open **`index.html`** in a modern browser. The top navigation opens `workspace.html` for the full toolset.
2. Choose a response shape, rate your confidence and select the reason for your prediction.
3. Drag the damping ratio from 0 through 1.5. Compare the pole plane, displacement and step response; replay synchronizes the mass and the point on the curve.
4. Answer the transfer question without the original curve. Both the prediction and the reasoning count. Download your evidence as JSON.
5. Use **Practice & profile** for 30 questions covering 14 misconception labels and six topics. Record confidence before selecting an option; the profile separates distinct first answers from repeated practice.

## 📊 Evidence and progress

The motion lab stores its current attempt under `cw.motion.1` (Start over clears it); practice uses `controlwise.v1` separately. The profile ranks topics for review from response history: a possible misconception is flagged from a single first response, while stronger flags require distinct first responses across multiple items. Self-rated confidence is shown separately. Local file storage behavior depends on the browser — download the report to retain it across devices.

Automated checks cover continuity around critical damping, pole locations, settling behavior and the requirement for correct reasoning.

## 🗂️ Project structure

```text
├── index.html / workspace.html   # entry pages
├── motion.js                     # analytical second-order model + evidence logic
├── lesson.js                     # predict → experiment → transfer lesson flow
├── data.js                       # 30 questions, tagged distractors, 14 misconceptions
├── engine.js                     # adaptive practice selection
├── app.js                        # profile, lessons and simulations UI
└── *.test.js                     # Node test suite (24 tests)
```

## ✅ Verification

```bash
node --test   # Node.js 22 or newer — 24/24 passing
```

## ⚠️ Honest limits

- The pilot evaluation is **pre-registered, not run** — no learning-outcome results are claimed. The proposed pilot uses parallel pre/post items, first attempts and high-confidence errors, and a delayed new item; the primary measure is the fraction who can explain a new response correctly.
- One representative lesson (damping / poles) is fully built; other topics are practice questions, not full lessons.
- Progress lives in browser local storage; use the JSON export to keep it.

## 🗺️ Roadmap

- [ ] Run the pre-registered pilot with a real class
- [ ] Full predict–experiment–transfer lessons for the remaining five topics
- [ ] Teacher view aggregating misconception flags across a class
- [ ] Delayed-retention follow-up items

## 🤖 AI disclosure

Built with HTML, CSS and JavaScript. AI assistance supported implementation, interface design, test development and documentation.

<div align="center">
<sub>ControlWise · ConstructEd 2026 · <a href="https://youtu.be/0_7oqKRqhbw">Demo video</a> · <a href="https://devpost.com/software/controlwise">Devpost</a></sub>
</div>
