const { motion, poles, evidence } = require('./motion');
const test = require('node:test'), assert = require('node:assert/strict');
test('critical response and both neighboring regimes agree', () => {
    for (const z of [.999999, 1, 1.000001])
        assert.ok(Math.abs(motion(z, .2) - (1 - 2 / Math.E)) < .00001);
});
test('poles obey the characteristic polynomial; damped motion settles', () => {
    for (const z of [.2, 1, 1.5]) {
        for (const [x, y] of poles(z))
            assert.ok(Math.hypot(x * x - y * y + 10 * z * x + 25, 2 * x * y + 10 * z * y) < 1e-9);
        assert.ok(Math.abs(motion(z, 20) - 1) < 1e-7);
    }
    assert.equal(motion(0, Math.PI / 5), 2);
});
test('correct answer without reasoning does not pass transfer', () => {
    assert.equal(evidence({ r: 0 }, { a: 2, r: 0 }), 'Check your reasoning');
    assert.equal(evidence({ r: 1 }, { a: 2, r: 1 }), 'Transfer passed');
});
