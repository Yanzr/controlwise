'use strict';
// Unit step of wn²/(s²+2ζwn s+wn²), zero initial conditions.
function motion(z, t, w = 5) {
    if (!(z >= 0 && t >= 0 && w > 0))
        throw RangeError('Check damping, time and frequency');
    const a = w * z, b = w * Math.sqrt(Math.abs(1 - z * z));
    if (b < 1e-7)
        return 1 - (1 + a * t) * Math.exp(-a * t);
    if (z < 1)
        return 1 - Math.exp(-a * t) * (Math.cos(b * t) + a / b * Math.sin(b * t));
    const p = -a + b, q = -a - b;
    return 1 + (q * Math.exp(p * t) - p * Math.exp(q * t)) / (p - q);
}
function poles(z) {
    const b = 5 * Math.sqrt(Math.abs(1 - z * z));
    return z < 1 ? [[-5 * z, b], [-5 * z, -b]] : [[-5 * z + b, 0], [-5 * z - b, 0]];
}
function evidence(first, last) {
    const right = last.a === 2 && last.r === 1;
    if (right)
        return 'Transfer passed';
    if (first.r === 1 && last.r === 0)
        return 'Repeated misconception';
    if (last.a === 2)
        return 'Check your reasoning';
    return 'Review the pole pair';
}
if (typeof module !== 'undefined')
    module.exports = { motion, poles, evidence };
