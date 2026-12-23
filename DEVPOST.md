# ControlWise

Predict the motion of a damped system, test the prediction and explain a new pair of poles.

## Inspiration

A student may know that a stable system settles yet reject every curve that crosses its final value. A single multiple-choice score hides that distinction. ControlWise asks for a prediction, a reason and confidence before revealing the experiment. A second task changes the representation from a transfer function to poles.

## What it does

Choose a response shape, rate your confidence and select the reason for your prediction.

Drag the damping ratio from 0 through 1.5. Compare the pole plane, displacement and step response. Replay synchronizes the mass and the point on the curve.

Answer the transfer question without the original curve. Both the prediction and the reasoning count. Download your evidence as JSON.

Use Practice & profile for 30 questions covering 14 misconception labels and six topics. Record confidence before selecting an option. The profile separates distinct first answers from repeated practice.

## How it works

The motion lab uses the exact unit step of a second-order system with natural frequency 5 rad/s. It evaluates distinct analytical forms for complex, repeated and distinct real poles. The original system has poles −1 ± j√24. The transfer task uses −2 ± 3j. Correctly identifying the second response and explaining the role of the real and imaginary parts earns a transfer pass.

## Evaluation and next steps

Automated checks cover continuity around critical damping, pole locations, settling behavior and the requirement for correct reasoning. Learning outcomes are a separate question. The proposed pilot uses parallel pre- and post-test items, records first attempts and high-confidence errors, and repeats a new item after a delay. The primary measure is the fraction who can explain a new response correctly. A follow-up comparison with ordinary answer feedback would test the contribution of the experiment.

## Development

Built with HTML, CSS and JavaScript. AI assistance supported implementation, interface design, test development and documentation. 
