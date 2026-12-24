# ControlWise

Predict the motion of a damped system, test the prediction and explain a new pair of poles.

**Demo video:** https://youtu.be/0_7oqKRqhbw · **Devpost:** https://devpost.com/software/controlwise

![Application view](thumbnail.png)

## Quick start

Extract the entire folder and open index.html in a modern browser. No installation is required. The top navigation opens workspace.html for the full toolset.

1. Choose a response shape, rate your confidence and select the reason for your prediction.
2. Drag the damping ratio from 0 through 1.5. Compare the pole plane, displacement and step response. Replay synchronizes the mass and the point on the curve.
3. Answer the transfer question without the original curve. Both the prediction and the reasoning count. Download your evidence as JSON.
4. Use Practice & profile for 30 questions covering 14 misconception labels and six topics. Record confidence before selecting an option. The profile separates distinct first answers from repeated practice.

## Method

The motion lab uses the exact unit step of a second-order system with natural frequency 5 rad/s. It evaluates distinct analytical forms for complex, repeated and distinct real poles. The original system has poles −1 ± j√24. The transfer task uses −2 ± 3j. Correctly identifying the second response and explaining the role of the real and imaginary parts earns a transfer pass.

## Evidence and progress

The motion lab stores its current attempt under cw.motion.1. Start over clears that attempt. Practice uses controlwise.v1 separately. The practice profile ranks topics for review using the existing response history. A possible misconception is flagged from a single first response and multiple items require distinct first responses. Self-rated confidence is shown separately. Local file storage behavior depends on the browser. Download the report to retain it across devices.

## Code

motion.js supplies the analytical model and evidence logic. lesson.js drives the linked experiment. data.js contains tagged distractors, engine.js selects practice questions and app.js renders the profile, lessons and simulations.

## Verification

Run `node --test` in this directory with Node.js 22 or newer.
