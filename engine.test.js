/* ControlWise automated tests — run with:  node --test tests/engine.test.js
   Covers: item-bank integrity, diagnosis (misconception tagging/exposure),
   adaptive selection, misconception profile scoring, learning-path ordering,
   simulation math (2nd-order + PID), and report export. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Data = require('./data.js');
const Engine = require('./engine.js');

const { TOPICS, MISCONCEPTIONS, QUESTIONS } = Data;
const miscIds = new Set(MISCONCEPTIONS.map(m => m.id));
const topicIds = new Set(TOPICS.map(t => t.id));

function correctIndex(q) { return q.options.findIndex(o => o.misconception === null); }
function wrongIndex(q, miscId) {
  return q.options.findIndex(o => o.misconception === miscId);
}
function anyWrongIndex(q) { return q.options.findIndex(o => o.misconception !== null); }

/* ---------- item bank integrity ---------- */

test('bank: 30 questions, 6 topics, every topic covered', () => {
  assert.equal(QUESTIONS.length, 30);
  assert.equal(TOPICS.length, 6);
  for (const t of TOPICS) {
    assert.ok(QUESTIONS.filter(q => q.topic === t.id).length >= 4, t.id);
  }
});

test('bank: each question has exactly one correct option and 3 tagged distractors', () => {
  const ids = new Set();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), 'duplicate id ' + q.id); ids.add(q.id);
    assert.ok(topicIds.has(q.topic), q.id + ' topic');
    assert.ok([1, 2, 3].includes(q.difficulty), q.id + ' difficulty');
    assert.equal(q.options.length, 4, q.id);
    assert.equal(q.options.filter(o => o.misconception === null).length, 1, q.id);
    for (const o of q.options) {
      assert.ok(o.text.length > 10, q.id + ' option text');
      assert.ok(o.why.length > 10, q.id + ' explanation');
      if (o.misconception !== null) assert.ok(miscIds.has(o.misconception), q.id + ' -> ' + o.misconception);
    }
    // distractors in one item must diagnose distinct misconceptions
    const tags = q.options.map(o => o.misconception).filter(Boolean);
    assert.equal(new Set(tags).size, tags.length, q.id + ' distinct tags');
  }
});

test('bank: every misconception is diagnosable (offered at least twice) and has a lesson', () => {
  assert.equal(MISCONCEPTIONS.length, 14);
  for (const m of MISCONCEPTIONS) {
    const offered = QUESTIONS.filter(q => q.options.some(o => o.misconception === m.id)).length;
    assert.ok(offered >= 2, m.id + ' offered ' + offered + ' times');
    assert.ok(topicIds.has(m.topic), m.id);
    assert.ok(m.lesson.title && m.lesson.idea && m.lesson.trap && m.lesson.check, m.id + ' lesson');
  }
});

/* ---------- diagnosis ---------- */

test('diagnosis: correct answer records no misconception, wrong answer tags it', () => {
  const state = Engine.createState();
  const q = QUESTIONS[0];
  const r1 = Engine.recordAnswer(state, q, correctIndex(q));
  assert.equal(r1.correct, true);
  assert.equal(r1.misconceptionId, null);

  const q2 = QUESTIONS[1];
  const wi = anyWrongIndex(q2);
  const r2 = Engine.recordAnswer(state, q2, wi);
  assert.equal(r2.correct, false);
  assert.equal(r2.misconceptionId, q2.options[wi].misconception);
  assert.equal(state.answers.length, 2);
  assert.equal(Engine.overallStats(state).accuracy, 0.5);
});

test('diagnosis: exposure counts every misconception offered in the item', () => {
  const state = Engine.createState();
  const q = QUESTIONS.find(x => x.id === 'fb1');
  Engine.recordAnswer(state, q, correctIndex(q));
  for (const o of q.options) {
    if (o.misconception) {
      assert.equal(state.misconceptionStats[o.misconception].exposures, 1, o.misconception);
      assert.equal(state.misconceptionStats[o.misconception].hits, 0, o.misconception);
    }
  }
});

test('diagnosis: invalid option index throws', () => {
  const state = Engine.createState();
  assert.throws(() => Engine.recordAnswer(state, QUESTIONS[0], 99));
});

/* ---------- adaptive selection ---------- */

test('adaptive: weak topic weight grows after repeated errors', () => {
  const state = Engine.createState();
  const before = Engine.topicWeights(state, TOPICS).normalized.pid;
  for (const q of QUESTIONS.filter(q => q.topic === 'pid')) {
    Engine.recordAnswer(state, q, anyWrongIndex(q));
  }
  const after = Engine.topicWeights(state, TOPICS).normalized.pid;
  assert.ok(after > before * 1.5, `pid weight ${before} -> ${after}`);
  // and it is now the single most-weighted topic
  const weights = Engine.topicWeights(state, TOPICS).normalized;
  assert.equal(Object.keys(weights).sort((a, b) => weights[b] - weights[a])[0], 'pid');
});

test('adaptive: mastery drops with errors, rises with correct answers', () => {
  const state = Engine.createState();
  assert.equal(Engine.topicMastery(state, 'pid'), 0.5);
  for (const q of QUESTIONS.filter(q => q.topic === 'pid')) {
    Engine.recordAnswer(state, q, anyWrongIndex(q));
  }
  assert.ok(Engine.topicMastery(state, 'pid') < 0.2);
  const state2 = Engine.createState();
  for (const q of QUESTIONS.filter(q => q.topic === 'pid')) {
    Engine.recordAnswer(state2, q, correctIndex(q));
  }
  assert.ok(Engine.topicMastery(state2, 'pid') > 0.8);
});

test('adaptive: next question avoids repeats within a session and targets weakness', () => {
  const state = Engine.createState();
  // Fail every PID question in a first session, then start a fresh session.
  for (const q of QUESTIONS.filter(q => q.topic === 'pid')) {
    Engine.recordAnswer(state, q, anyWrongIndex(q));
  }
  state.session = { target: 12, answeredIds: [], startedAt: null };
  const seen = new Set();
  let pidPicks = 0;
  for (let i = 0; i < 12; i++) {
    const q = Engine.selectNextQuestion(state, QUESTIONS, TOPICS);
    assert.ok(q, 'question ' + i);
    assert.ok(!seen.has(q.id), 'no repeat within session: ' + q.id);
    seen.add(q.id);
    if (q.topic === 'pid') pidPicks++;
    Engine.recordAnswer(state, q, correctIndex(q));
  }
  assert.ok(pidPicks >= 2, 'weak topic revisited, pid picks=' + pidPicks);
  assert.equal(Engine.overallStats(state).sessionComplete, true);
});

/* ---------- misconception profile ---------- */

test('profile: repeatedly chosen misconception ranks first with strong level', () => {
  const state = Engine.createState();
  const target = 'feedback-always-stabilizes';
  let chosen = 0;
  for (const q of QUESTIONS) {
    const idx = wrongIndex(q, target);
    if (idx !== -1 && chosen < 3) { Engine.recordAnswer(state, q, idx); chosen++; }
  }
  assert.equal(chosen, 3);
  const profile = Engine.misconceptionProfile(state, MISCONCEPTIONS);
  assert.equal(profile[0].id, target);
  assert.equal(profile[0].hits, 3);
  assert.equal(profile[0].level, 'strong');
  assert.ok(profile[0].strength > 0.8);
  // untouched misconceptions report not-observed with zero score
  const untouched = profile.filter(r => r.exposures === 0);
  for (const r of untouched) { assert.equal(r.level, 'not-observed'); assert.equal(r.score, 0); }
});

test('profile: correct answers dilute strength (exposure without hit)', () => {
  const state = Engine.createState();
  const target = 'overshoot-damping-inverse';
  const offering = QUESTIONS.filter(q => wrongIndex(q, target) !== -1);
  Engine.recordAnswer(state, offering[0], wrongIndex(offering[0], target));
  const afterHit = Engine.misconceptionProfile(state, MISCONCEPTIONS).find(r => r.id === target);
  for (const q of offering.slice(1)) Engine.recordAnswer(state, q, correctIndex(q));
  const afterCorrect = Engine.misconceptionProfile(state, MISCONCEPTIONS).find(r => r.id === target);
  assert.ok(afterCorrect.strength < afterHit.strength,
    `${afterHit.strength} -> ${afterCorrect.strength}`);
  assert.ok(afterCorrect.confidence > afterHit.confidence);
});

/* ---------- learning path ---------- */

test('learning path: ordered by evidence, completed lessons sink to the end', () => {
  const state = Engine.createState();
  // Hit one misconception twice, another once.
  const twice = QUESTIONS.filter(q => wrongIndex(q, 'integral-always-fixes') !== -1).slice(0, 2);
  twice.forEach(q => Engine.recordAnswer(state, q, wrongIndex(q, 'integral-always-fixes')));
  const once = QUESTIONS.find(q => wrongIndex(q, 'bode-magnitude-only') !== -1 &&
    !state.answers.some(a => a.qId === q.id));
  Engine.recordAnswer(state, once, wrongIndex(once, 'bode-magnitude-only'));

  let path = Engine.learningPath(state, MISCONCEPTIONS);
  assert.ok(path.length >= 2);
  assert.equal(path[0].misconceptionId, 'integral-always-fixes');
  assert.equal(path[0].step, 1);
  assert.ok(path[0].lessonTitle.length > 10);

  state.completedLessons.push('integral-always-fixes');
  path = Engine.learningPath(state, MISCONCEPTIONS);
  assert.equal(path[path.length - 1].misconceptionId, 'integral-always-fixes');
  assert.equal(path[path.length - 1].completed, true);
});

/* ---------- simulation math ---------- */

test('sim: 2nd-order overshoot matches analytic formula (zeta=0.5 -> ~16.3%)', () => {
  // sigma=1, wd=sqrt(3) => wn=2, zeta=0.5
  const res = Engine.stepResponseSecondOrder(1, Math.sqrt(3), 8, 400);
  assert.equal(res.stable, true);
  assert.ok(Math.abs(res.zeta - 0.5) < 1e-9);
  assert.ok(Math.abs(res.overshootPercent - 16.3) < 0.2, String(res.overshootPercent));
  const peak = Math.max(...res.points.map(p => p.y));
  assert.ok(Math.abs(peak - 1.163) < 0.01, 'sampled peak ' + peak);
  assert.ok(Math.abs(res.settlingTime2pct - 4) < 1e-9);
  const last = res.points[res.points.length - 1].y;
  assert.ok(Math.abs(last - 1) < 0.01, 'settles to 1, got ' + last);
});

test('sim: critically damped (wd=0) has no overshoot; RHP pole is unstable', () => {
  const crit = Engine.stepResponseSecondOrder(2, 0, 8, 200);
  assert.equal(crit.overshootPercent, 0);
  assert.ok(Math.max(...crit.points.map(p => p.y)) <= 1.0001);
  const unstable = Engine.stepResponseSecondOrder(-0.5, 2, 8, 200);
  assert.equal(unstable.stable, false);
  assert.equal(unstable.overshootPercent, null);
  assert.equal(unstable.settlingTime2pct, null);
});

test('sim: PID integral action removes steady-state error, P-only does not', () => {
  const pOnly = Engine.pidStepResponse({ kp: 3, ki: 0, kd: 0 }, 10, 250);
  assert.equal(pOnly.diverged, false);
  // theory: ess = 1/(1+Kp*G(0)) = 1/4 = 0.25
  assert.ok(Math.abs(pOnly.steadyStateError - 0.25) < 0.01, String(pOnly.steadyStateError));
  const withI = Engine.pidStepResponse({ kp: 3, ki: 1, kd: 0.5 }, 10, 250);
  assert.ok(Math.abs(withI.steadyStateError) < 0.01, String(withI.steadyStateError));
});

test('sim: excessive Ki increases overshoot vs balanced tuning', () => {
  const balanced = Engine.pidStepResponse({ kp: 3, ki: 1, kd: 0.5 }, 10, 250);
  const hot = Engine.pidStepResponse({ kp: 3, ki: 6, kd: 0 }, 10, 250);
  assert.ok(hot.overshootPercent > balanced.overshootPercent + 5,
    `balanced ${balanced.overshootPercent}% vs hot ${hot.overshootPercent}%`);
});

/* ---------- report export ---------- */

test('export: markdown report contains profile, path, and stats', () => {
  const state = Engine.createState();
  const q = QUESTIONS.find(x => wrongIndex(x, 'stability-means-no-oscillation') !== -1);
  Engine.recordAnswer(state, q, wrongIndex(q, 'stability-means-no-oscillation'));
  const md = Engine.exportReportMarkdown(state, TOPICS, MISCONCEPTIONS, '2026-12-29T00:00:00Z');
  assert.ok(md.includes('# ControlWise'));
  assert.ok(md.includes('Stable means no oscillation'));
  assert.ok(md.includes('Recommended learning path'));
  assert.ok(md.includes('Topic mastery'));
  assert.ok(md.includes('Questions answered: 1'));
});

/* ---------- bank stats, coverage damping, guided demo ---------- */

test('bank stats: derived counts match the shipped bank (30/14/6, all distractors tagged)', () => {
  const stats = Engine.bankStats(QUESTIONS, TOPICS, MISCONCEPTIONS);
  assert.equal(stats.questionCount, 30);
  assert.equal(stats.misconceptionCount, 14);
  assert.equal(stats.topicCount, 6);
  assert.equal(stats.lessonCount, 14);
  assert.equal(stats.distractorCount, 90);
  assert.equal(stats.taggedDistractorCount, 90, 'every distractor diagnoses a misconception');
  assert.equal(stats.sessionTarget, 12);
  for (const t of TOPICS) assert.equal(stats.questionsPerTopic[t.id], 5, t.id);
});

test('adaptive: session coverage damping prevents single-topic collapse', () => {
  // A learner who answers everything wrong must still be sampled across topics:
  // no topic may take more than half of a 12-question session, and at least
  // 5 of 6 topics must appear (coverage before depth).
  const state = Engine.createState();
  const perTopic = {};
  for (let i = 0; i < 12; i++) {
    const q = Engine.selectNextQuestion(state, QUESTIONS, TOPICS);
    perTopic[q.topic] = (perTopic[q.topic] || 0) + 1;
    Engine.recordAnswer(state, q, anyWrongIndex(q));
  }
  const counts = Object.values(perTopic);
  assert.ok(Object.keys(perTopic).length >= 5, JSON.stringify(perTopic));
  assert.ok(Math.max(...counts) <= 6, JSON.stringify(perTopic));
});

test('demo script: deterministic 12 steps, 5 correct / 7 diagnosed, all topics covered', () => {
  const a = Engine.demoScript(QUESTIONS, TOPICS);
  const b = Engine.demoScript(QUESTIONS, TOPICS);
  assert.deepEqual(a.steps, b.steps, 'demo must be reproducible');
  assert.equal(a.steps.length, 12);
  assert.equal(a.steps.filter(s => s.correct).length, 5);
  const wrong = a.steps.filter(s => !s.correct);
  assert.equal(wrong.length, 7);
  for (const s of wrong) {
    assert.ok(Engine.DEMO_TARGET_MISCONCEPTIONS.includes(s.misconceptionId), s.misconceptionId);
    const q = QUESTIONS.find(x => x.id === s.questionId);
    assert.equal(q.options[s.optionIndex].misconception, s.misconceptionId);
  }
  assert.equal(new Set(a.steps.map(s => s.questionId)).size, 12, 'no repeats');
  assert.equal(new Set(a.steps.map(s => s.topic)).size, 6, 'every topic sampled');
  assert.equal(Engine.overallStats(a.state).sessionComplete, true);
});

test('demo script: final profile flags misconceptions and yields a learning path', () => {
  const { state } = Engine.demoScript(QUESTIONS, TOPICS);
  const flagged = Engine.misconceptionProfile(state, MISCONCEPTIONS).filter(r => r.hits > 0);
  assert.ok(flagged.length >= 4, 'flagged=' + flagged.length);
  assert.ok(flagged[0].level === 'emerging' || flagged[0].level === 'strong', flagged[0].level);
  const path = Engine.learningPath(state, MISCONCEPTIONS);
  assert.equal(path.length, flagged.length);
  assert.equal(path[0].misconceptionId, flagged[0].id);
  // inputs are not mutated by building a demo script
  assert.equal(QUESTIONS.length, 30);
});
