'use strict';
const $ = id => document.getElementById(id);
const key = 'cw.motion.1';
let state = { step: 0, z: .2, first: null, last: null }, frame;
try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved)
        state = saved;
}
catch { }
function save() {
    try {
        localStorage.setItem(key, JSON.stringify(state));
        $('storage').textContent = 'Progress saved on this device';
    }
    catch {
        $('storage').textContent = 'Session only';
    }
}
const names = ['Predict', 'Experiment', 'Transfer', 'Evidence'];
const answers = [['Approach 1 without crossing it', 'Cross 1, then settle', 'Oscillate indefinitely', 'Grow without bound'], ['Move away from equilibrium', 'Settle without oscillating', 'Oscillate with a shrinking envelope', 'Keep a constant amplitude']];
const reasons = [['The roots have a negative real part and a nonzero imaginary part.', 'Stable systems cannot oscillate.', 'Any complex pair implies sustained motion.', 'I am guessing.'], ['A stable response cannot cross its final value.', 'The real part sets decay and the imaginary part sets frequency.', 'The real part sets frequency.', 'I am guessing.']];
const levels = ['Unsure', 'Fairly sure', 'Certain'];
function go(step) { state.step = step; delete state.draft; save(); render(); }
$('restart').onclick = () => { if (confirm('Clear this motion lab attempt?')) {
    state = { step: 0, z: .2 };
    go(0);
} };
function choices(id, title, items) {
    return '<div class="group"><b>' + title + '</b>' + items.map((v, i) => '<button class="' + (id === 'c' ? '' : 'choice') + '" id="' + id + i + '" aria-pressed="' + (state.draft[id] === i) + '">' + (id === 'a' ? spark(v) : '') + v + '</button>').join('') + '</div>';
}
function render() {
    cancelAnimationFrame(frame);
    $('steps').innerHTML = names.map((v, i) => '<div class="' + (i === state.step ? 'here' : i < state.step ? 'done' : '') + '">' + (i + 1) + '　' + v + '</div>').join('');
    if (state.step === 1)
        return lab();
    if (state.step === 3)
        return result();
    const n = state.step === 2 ? 1 : 0;
    state.draft = state.draft || {};
    $('lesson').innerHTML = '<h1>' + (n ? 'What do these poles predict?' : 'Can a stable system oscillate?') + '</h1><div class="grid"><section class="diagram">' + (n ?
        '<small>New plant / no zeros</small><div class="math">p₁,₂ = −2 ± 3j</div>' + plane([[-2, 3], [-2, -3]]) + '<p>Assume unit DC gain. Predict the response to a unit step from rest.</p>' :
        '<small>Spring & damper / from rest</small><div class="math">G(s) = 25 / (s² + 2s + 25)</div><svg viewBox="0 0 420 230" role="img" aria-label="Mass with a spring and a damper attached to a wall"><g fill="none" stroke="#226353" stroke-width="4"><path d="M40 36V185H380M40 80H70l10 -18 18 36 18 -36 18 36 18 -36 10 18H215M40 146H110M157 130H110V162H157M140 135V157M140 146H215"/><rect x="215" y="45" width="104" height="126" rx="5" fill="#fffefa"/><circle cx="240" cy="178" r="7"/><circle cx="294" cy="178" r="7"/><path stroke="#b74e20" d="M319 100H392l-12 -9m12 9 -12 9"/></g><g font-family="Georgia" font-size="21" fill="#183e37"><text x="260" y="113">m</text><text x="103" y="45">k</text><text x="120" y="120">c</text><text x="344" y="82">F</text></g></svg><p>A force moves the mass toward a new equilibrium. Its final displacement is normalized to 1. Predict the path it takes.</p>') +
        '</section><article>' + choices('a', 'Response', answers[n]) + choices('c', 'How confident are you?', levels) + choices('r', 'What led you there?', reasons[n]) + '<button id="next" class="primary">' + (n ? 'View evidence' : 'Test my prediction →') + '</button></article></div>';
    function check() { $('next').disabled = !['a', 'c', 'r'].every(k => Number.isInteger(state.draft[k])); }
    check();
    for (const k of ['a', 'c', 'r']) {
        const buttons = document.querySelectorAll('.group button[id^="' + k + '"]');
        buttons.forEach((b, i) => b.onclick = () => {
            state.draft[k] = i;
            buttons.forEach(v => v.setAttribute('aria-pressed', String(v === b)));
            check();
            save();
        });
    }
    $('next').onclick = () => { state[n ? 'last' : 'first'] = { ...state.draft, time: new Date().toISOString() }; go(state.step + 1); };
}
function plane(pair) {
    const X = x => 270 + x * 15, Y = y => 102 - y * 15;
    return '<svg viewBox="0 0 310 210" role="img" aria-label="Pole locations in the complex plane"><path stroke="#789b90" d="M12 102H305M270 10V194"/><g fill="#46635c" font-size="13"><text x="278" y="22">Im</text><text x="281" y="120">Re</text><text x="111" y="120">−10</text><text x="188" y="120">−5</text><text x="275" y="43">4j</text></g>' + pair.map(([x, y]) => '<path stroke="#b84d18" stroke-width="3" d="M' + (X(x) - 5) + ' ' + (Y(y) - 5) + 'l10 10m0 -10l-10 10"/>').join('') + '</svg>';
}
function lab() {
    const f = state.first;
    $('lesson').innerHTML = '<h1>Move the poles. Watch the response.</h1><p>Your prediction: ' + answers[0][f.a] + '. ' + (f.a === 1 && f.r === 0 ? 'Both the prediction and reason agree.' : f.a === 1 ? 'Your prediction fits. Revisit the reason below.' : 'Compare it with the curve at ζ = 0.2.') + '</p><div class="grid"><section><small>Damping ratio / ωₙ = 5 rad/s</small><output id="zval"></output><input aria-label="Damping ratio" type="range" min="0" max="160" value="' + Math.round(state.z * 100) + '" id="z"><div class="row"><button id="z20">0.2</button><button id="z100">Critical</button><button id="z150">1.5</button></div><div id="pole"></div><output id="coords"></output></section><section><div class="row"><small>Unit-step response</small><button id="play">Replay</button></div><div id="mechanism"></div><div id="plot"></div><p id="explain"></p><button class="primary" id="next">Try a new pole pair →</button></section></div>';
    function draw() {
        cancelAnimationFrame(frame);
        const z = state.z = +$('z').value / 100, p = poles(z);
        $('zval').textContent = 'ζ = ' + z.toFixed(2);
        $('pole').innerHTML = plane(p);
        $('coords').textContent = 'p₁,₂ = ' + (z < 1 ? p[0][0].toFixed(2) + ' ± ' + p[0][1].toFixed(2) + 'j' : p.map(v => v[0].toFixed(2)).join(', '));
        const line = Array.from({ length: 401 }, (_, i) => (40 + i) + ',' + (234 - 105 * motion(z, i / 80)).toFixed(2)).join(' ');
        $('plot').innerHTML = '<svg viewBox="0 0 470 275" role="img" aria-label="Step response from zero to five seconds"><path stroke="#89a59c" fill="none" d="M40 24V234H440"/><path stroke="#b84d18" stroke-dasharray="5 4" d="M40 129H440"/><g font-size="14" fill="#46635c"><text x="14" y="28">2</text><text x="14" y="134">1</text><text x="14" y="235">0</text><text x="34" y="254">0</text><text x="418" y="254">5 s</text></g><polyline stroke="#006951" stroke-width="3" fill="none" points="' + line + '"/><circle id="dot" cx="440" cy="' + (234 - 105 * motion(z, 5)) + '" fill="#b84d18" r="6"/></svg>';
        $('explain').textContent = z === 0 ? 'These poles lie on the imaginary axis. The oscillation persists.' : z < 1 ? 'The negative real part makes the envelope shrink. The imaginary part sets the oscillation frequency. Peak overshoot: ' + (100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z))).toFixed(1) + '%.' : z === 1 ? 'Two poles coincide at −5. This is critical damping. The response approaches 1 without overshoot.' : 'Both poles are real and negative. The pole closer to zero dominates the slow return to equilibrium.';
        mechanism(z);
        save();
    }
    $('z').oninput = draw;
    [20, 100, 150].forEach(v => $('z' + v).onclick = () => { $('z').value = v; draw(); });
    $('play').onclick = () => {
        cancelAnimationFrame(frame);
        const start = performance.now();
        function tick(now) {
            const t = Math.min(5, Math.max(0, (now - start) / 1000));
            $('mass').setAttribute('transform', 'translate(' + (motion(state.z, t) * 108) + ' 0)');
            $('spring').setAttribute('transform', 'scale(' + (1 + motion(state.z, t) * 108 / 80) + ' 1)');
            $('dot').setAttribute('cx', 40 + t * 80);
            $('dot').setAttribute('cy', 234 - 105 * motion(state.z, t));
            if (t < 5)
                frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
    };
    $('next').onclick = () => go(2);
    draw();
}
function result() {
    const status = evidence(state.first, state.last);
    $('lesson').innerHTML = '<h1>' + status + '</h1><div class="grid">' + [state.first, state.last].map((a, n) => '<section><small>' + (n ? 'New pole pair' : 'First prediction') + ' / ' + levels[a.c] + '</small><h2>' + answers[n][a.a] + '</h2><p>' + reasons[n][a.r] + '</p><b class="tag">' + (a.a === n + 1 ? 'Response correct' : 'Revisit response') + ' · ' + (a.r === n ? 'Reason correct' : 'Revisit reason') + '</b></section>').join('') + '</div><section style="margin-top:20px"><h2>Why the oscillation fades</h2><p>The original poles are −1 ± j√24. The new pair −2 ± 3j gives an envelope proportional to e⁻²ᵗ and an oscillation at 3 rad/s. Both responses cross the final value and settle.</p><div class="row"><button id="download">Download evidence ↓</button><a href="workspace.html">Continue to adaptive practice →</a></div></section>';
    $('download').onclick = () => {
        const a = document.createElement('a');
        a.download = 'motion-evidence.json';
        a.href = URL.createObjectURL(new Blob([JSON.stringify({ status, attempts: [state.first, state.last].map((v, i) => ({ time: v.time, answer: answers[i][v.a], reason: reasons[i][v.r], confidence: levels[v.c] })) }, null, 2)], { type: 'application/json' }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 500);
    };
}
render();
function spark(v) {
    const d = ['Approach', 'Settle'].includes(v.split(' ')[0]) ? 'M2 27Q14 5 30 5H75' :
        /indefinitely|constant/.test(v) ? 'M2 26Q11 -18 20 14T38 14T56 14T74 14' :
            /Grow|away/.test(v) ? 'M2 25Q54 25 74 2' : 'M2 26Q10 -10 20 9T38 11T56 12L74 12';
    return '<svg aria-hidden="true" class="spark" viewBox="0 0 78 30"><path stroke="currentColor" stroke-width="2" fill="none" d="' + d + '"/></svg>';
}
function mechanism(z) {
    const x = 108 * motion(z, 5);
    $('mechanism').innerHTML = '<svg viewBox="0 0 420 94" aria-label="Spring displacement"><g transform="translate(22 0)" stroke="#265848" stroke-width="2" fill="none"><path d="M0 10V78H375M0 14L-8 22M0 28L-8 36M0 42L-8 50M0 56L-8 64"/><path d="M188 5V82" stroke-dasharray="4 4" stroke="#b84d18"/><path id="spring" transform="scale(' + (1 + x / 80) + ' 1)" vector-effect="non-scaling-stroke" d="M0 46H8l4 -12 8 24 8 -24 8 24 8 -24 8 24 8 -24 8 24 4 -12H80"/><g id="mass" transform="translate(' + x + ' 0)"><rect x="80" y="18" width="64" height="52" rx="6" fill="#166851"/><circle cx="94" cy="74" r="4"/><circle cx="130" cy="74" r="4"/><text x="103" y="50" fill="white" stroke="none" font-family="Georgia" font-size="19">m</text></g></g></svg>';
}
