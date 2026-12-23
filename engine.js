/* ControlWise diagnostic engine — pure logic, no DOM.
   Runs in the browser (window.ControlWiseEngine) and under Node (module.exports)
   so the exact code the UI uses is what the automated tests exercise.

   Model
   -----
   - Each question option is either correct or tagged with one misconception id.
   - Answering exposes every misconception represented among the options
     (the learner saw and rejected/accepted each idea) and "hits" the chosen one.
   - Misconception strength is a smoothed hit rate; confidence grows with exposures.
   - Topic mastery is Laplace-smoothed accuracy; adaptive selection weights topics
     by error rate + uncertainty, matches difficulty to mastery, and damps topics
     already sampled this session so coverage never collapses onto one topic. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ControlWiseEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function createState() {
    return {
      version: 1,
      answers: [],               // {qId, topic, correct, misconceptionId, ts}
      topicStats: {},            // topicId -> {attempts, correct}
      misconceptionStats: {},    // misconceptionId -> {exposures, hits}
      completedLessons: [],      // misconceptionIds
      session: { target: 12, answeredIds: [], startedAt: null }
    };
  }

  function topicStat(state, topicId) {
    if (!state.topicStats[topicId]) state.topicStats[topicId] = { attempts: 0, correct: 0 };
    return state.topicStats[topicId];
  }
  function miscStat(state, id) {
    if (!state.misconceptionStats[id]) state.misconceptionStats[id] = { exposures: 0, hits: 0 };
    return state.misconceptionStats[id];
  }

  /* Record one answer. Mutates state (UI persists it) and returns the diagnosis. */
  function recordAnswer(state, question, optionIndex, now) {
    if (!question || !question.options || !question.options[optionIndex]) {
      throw new Error('recordAnswer: invalid question or option index');
    }
    var chosen = question.options[optionIndex];
    var correct = chosen.misconception === null;

    // Exposure: every distinct misconception offered in this item was considered.
    var seen = {};
    question.options.forEach(function (opt) {
      if (opt.misconception && !seen[opt.misconception]) {
        seen[opt.misconception] = true;
        miscStat(state, opt.misconception).exposures += 1;
      }
    });
    if (!correct) miscStat(state, chosen.misconception).hits += 1;

    var ts = topicStat(state, question.topic);
    ts.attempts += 1;
    if (correct) ts.correct += 1;

    if (!state.session.startedAt) state.session.startedAt = now || Date.now();
    if (state.session.answeredIds.indexOf(question.id) === -1) {
      state.session.answeredIds.push(question.id);
    }
    state.answers.push({
      qId: question.id, topic: question.topic, correct: correct,
      misconceptionId: correct ? null : chosen.misconception,
      ts: now || Date.now()
    });
    return { correct: correct, misconceptionId: correct ? null : chosen.misconception, why: chosen.why };
  }

  /* Laplace-smoothed accuracy in (0,1); 0.5 prior with no data. */
  function topicMastery(state, topicId) {
    var s = state.topicStats[topicId];
    if (!s || s.attempts === 0) return 0.5;
    return (s.correct + 1) / (s.attempts + 2);
  }

  /* Adaptive topic weights (unnormalized + normalized).
     weight = 0.25 + 4 * smoothedErrorRate^2 + 0.6 * uncertainty
     - weak topics (high error) get sampled much more (quadratic emphasis),
     - mastered topics are deprioritized but never fully excluded,
     - unseen topics keep an exploration bonus so coverage never collapses. */
  function topicWeights(state, topics) {
    var raw = {};
    var total = 0;
    topics.forEach(function (t) {
      var s = state.topicStats[t.id] || { attempts: 0, correct: 0 };
      var errorRate = (s.attempts - s.correct + 1) / (s.attempts + 2); // smoothed
      var uncertainty = 1 / Math.sqrt(s.attempts + 1);
      raw[t.id] = 0.25 + 4 * errorRate * errorRate + 0.6 * uncertainty;
      total += raw[t.id];
    });
    var normalized = {};
    topics.forEach(function (t) { normalized[t.id] = raw[t.id] / total; });
    return { raw: raw, normalized: normalized };
  }

  /* Pick the next question adaptively.
     score = topicWeight * difficultyFit + noveltyBonus
     difficultyFit peaks when question difficulty matches current mastery
     (target difficulty = 1 + 2*mastery, on the 1..3 scale).
     Questions already answered in this session are excluded until the bank
     is exhausted, then least-recently answered becomes eligible again. */
  function selectNextQuestion(state, questions, topics) {
    if (!questions.length) return null;
    var weights = topicWeights(state, topics).normalized;
    var answeredInSession = {};
    state.session.answeredIds.forEach(function (id) { answeredInSession[id] = true; });
    var everAnswered = {};
    state.answers.forEach(function (a) { everAnswered[a.qId] = true; });

    // Session-coverage damping: a topic already sampled k times this session
    // is divided by (1 + 0.9k), so adaptation focuses without collapsing onto
    // one topic for the whole session (coverage before depth).
    var sessionTopicCount = {};
    questions.forEach(function (q) {
      if (answeredInSession[q.id]) sessionTopicCount[q.topic] = (sessionTopicCount[q.topic] || 0) + 1;
    });
    var pool = questions.filter(function (q) { return !answeredInSession[q.id]; });
    if (!pool.length) pool = questions.slice(); // bank exhausted: allow repeats

    var best = null, bestScore = -Infinity;
    pool.forEach(function (q) {
      var mastery = topicMastery(state, q.topic);
      var targetDifficulty = 1 + 2 * mastery;
      var difficultyFit = 1 - Math.abs(q.difficulty - targetDifficulty) / 3; // 1/3..1
      var novelty = everAnswered[q.id] ? 0 : 0.02;
      var score = ((weights[q.topic] || 0) * difficultyFit + novelty) /
        (1 + 0.9 * (sessionTopicCount[q.topic] || 0));
      if (score > bestScore) { bestScore = score; best = q; }
    });
    return best;
  }

  /* Misconception profile, strongest evidence first.
     strength   = smoothed hit rate  (hits + 0.5) / (exposures + 1)
     confidence = exposures / (exposures + 2)
     score      = strength * (0.4 + 0.6 * confidence)   -- ranking key
     level: strong > 0.50, emerging > 0.32, watch > 0 (any hit), else not-observed */
  function misconceptionProfile(state, misconceptions) {
    var rows = misconceptions.map(function (m) {
      var s = state.misconceptionStats[m.id] || { exposures: 0, hits: 0 };
      var strength = s.exposures === 0 ? 0 : (s.hits + 0.5) / (s.exposures + 1);
      var confidence = s.exposures / (s.exposures + 2);
      var score = s.hits === 0 ? 0 : strength * (0.4 + 0.6 * confidence);
      var level = 'not-observed';
      if (score > 0.50) level = 'strong';
      else if (score > 0.32) level = 'emerging';
      else if (s.hits > 0) level = 'watch';
      return {
        id: m.id, name: m.name, topic: m.topic, summary: m.summary,
        exposures: s.exposures, hits: s.hits,
        strength: strength, confidence: confidence, score: score, level: level
      };
    });
    rows.sort(function (a, b) { return b.score - a.score || b.hits - a.hits; });
    return rows;
  }

  /* Per-topic summary for radar/bar charts: mastery + attempts + accuracy. */
  function topicProfile(state, topics) {
    return topics.map(function (t) {
      var s = state.topicStats[t.id] || { attempts: 0, correct: 0 };
      return {
        id: t.id, name: t.name, short: t.short, color: t.color,
        attempts: s.attempts, correct: s.correct,
        accuracy: s.attempts ? s.correct / s.attempts : null,
        mastery: topicMastery(state, t.id)
      };
    });
  }

  /* Learning path: misconceptions with evidence, strongest first, each mapped to
     its targeted lesson. Completed lessons sink to the end (still listed). */
  function learningPath(state, misconceptions) {
    var byId = {};
    misconceptions.forEach(function (m) { byId[m.id] = m; });
    var profile = misconceptionProfile(state, misconceptions)
      .filter(function (r) { return r.hits > 0; });
    var steps = profile.map(function (r, i) {
      var m = byId[r.id];
      return {
        step: i + 1, misconceptionId: r.id, name: r.name, topic: r.topic,
        level: r.level, score: r.score, hits: r.hits, exposures: r.exposures,
        lessonTitle: m.lesson.title,
        completed: state.completedLessons.indexOf(r.id) !== -1
      };
    });
    steps.sort(function (a, b) {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return b.score - a.score;
    });
    steps.forEach(function (s, i) { s.step = i + 1; });
    return steps;
  }

  function overallStats(state) {
    var total = state.answers.length;
    var correct = state.answers.filter(function (a) { return a.correct; }).length;
    return {
      total: total, correct: correct,
      accuracy: total ? correct / total : null,
      sessionDone: state.session.answeredIds.length,
      sessionTarget: state.session.target,
      sessionComplete: state.session.answeredIds.length >= state.session.target
    };
  }

  /* ---- Simulation math -------------------------------------------------- */

  /* Standard 2nd-order step response for poles at -sigma ± j*wd.
     sigma > 0 stable, sigma = 0 marginal, sigma < 0 unstable (RHP).
     Analytic underdamped form; wd = 0 handled as repeated real pole.
     Returns sampled points plus engineering metrics. */
  function stepResponseSecondOrder(sigma, wd, tMax, n) {
    tMax = tMax || 8; n = n || 240;
    var wn = Math.sqrt(sigma * sigma + wd * wd);
    var zeta = wn === 0 ? 0 : sigma / wn;
    var points = [];
    for (var i = 0; i <= n; i++) {
      var t = (tMax * i) / n;
      var y;
      if (wd > 1e-9) {
        // y = 1 - e^{-sigma t} (cos(wd t) + (sigma/wd) sin(wd t))
        y = 1 - Math.exp(-sigma * t) * (Math.cos(wd * t) + (sigma / wd) * Math.sin(wd * t));
      } else if (Math.abs(sigma) > 1e-9) {
        // repeated real pole at -sigma: y = 1 - e^{-sigma t} (1 + sigma t)
        y = 1 - Math.exp(-sigma * t) * (1 + sigma * t);
      } else {
        y = 0; // double integrator at origin: no finite step response in this form
      }
      if (!isFinite(y)) y = y > 0 ? 1e6 : -1e6;
      points.push({ t: t, y: Math.max(-3, Math.min(4, y)) });
    }
    var overshoot = null;
    if (sigma > 0 && wd > 1e-9 && zeta < 1) {
      overshoot = 100 * Math.exp(-Math.PI * zeta / Math.sqrt(1 - zeta * zeta));
    } else if (sigma > 0) overshoot = 0;
    return {
      points: points, wn: wn, zeta: zeta,
      stable: sigma > 0, marginal: Math.abs(sigma) <= 1e-9,
      overshootPercent: overshoot,
      peakTime: wd > 1e-9 ? Math.PI / wd : null,
      settlingTime2pct: sigma > 0 ? 4 / sigma : null
    };
  }

  /* PID closed-loop step response by numeric integration.
     Plant: G(s) = 1/(s+1)^2  =>  y'' = -2y' - y + u
     Controller: u = Kp*e + Ki*∫e - Kd*y'   (derivative on measurement,
     so no derivative kick on setpoint steps). RK4, dt = 0.004 s. */
  function pidStepResponse(gains, tMax, n) {
    var kp = gains.kp, ki = gains.ki, kd = gains.kd;
    tMax = tMax || 10; n = n || 250;
    var dt = 0.004;
    var steps = Math.round(tMax / dt);
    var sampleEvery = Math.max(1, Math.floor(steps / n));
    var x = [0, 0, 0]; // y, y', integral of error
    function deriv(state) {
      var y = state[0], dy = state[1];
      var e = 1 - y;
      var u = kp * e + ki * state[2] - kd * dy;
      return [dy, -2 * dy - y + u, e];
    }
    var points = [{ t: 0, y: 0 }];
    var peak = 0, diverged = false;
    for (var i = 1; i <= steps; i++) {
      var k1 = deriv(x);
      var x2 = x.map(function (v, j) { return v + 0.5 * dt * k1[j]; });
      var k2 = deriv(x2);
      var x3 = x.map(function (v, j) { return v + 0.5 * dt * k2[j]; });
      var k3 = deriv(x3);
      var x4 = x.map(function (v, j) { return v + dt * k3[j]; });
      var k4 = deriv(x4);
      x = x.map(function (v, j) { return v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); });
      if (!isFinite(x[0]) || Math.abs(x[0]) > 50) { diverged = true; x[0] = Math.max(-3, Math.min(4, x[0] || 4)); }
      if (x[0] > peak) peak = x[0];
      if (i % sampleEvery === 0 || i === steps) {
        points.push({ t: i * dt, y: Math.max(-3, Math.min(4, x[0])) });
      }
      if (diverged) break;
    }
    var finalY = points[points.length - 1].y;
    return {
      points: points,
      overshootPercent: Math.max(0, (peak - 1) * 100),
      steadyStateError: diverged ? null : 1 - finalY,
      diverged: diverged
    };
  }


  /* ---- Item-bank statistics (hero badges / docs, derived — never hard-coded) -- */

  function bankStats(questions, topics, misconceptions) {
    var distractors = 0, taggedDistractors = 0;
    var perTopic = {};
    topics.forEach(function (t) { perTopic[t.id] = 0; });
    questions.forEach(function (q) {
      if (perTopic[q.topic] !== undefined) perTopic[q.topic] += 1;
      q.options.forEach(function (opt) {
        if (opt.misconception !== null) {
          distractors += 1;
          if (opt.misconception) taggedDistractors += 1;
        }
      });
    });
    return {
      questionCount: questions.length,
      topicCount: topics.length,
      misconceptionCount: misconceptions.length,
      lessonCount: misconceptions.filter(function (m) { return m.lesson; }).length,
      distractorCount: distractors,
      taggedDistractorCount: taggedDistractors,
      questionsPerTopic: perTopic,
      sessionTarget: createState().session.target
    };
  }

  /* ---- Guided-demo / sample-learner script --------------------------------
     A deterministic scripted learner who falls for six named misconceptions
     (at most twice each, 7 wrong / 5 correct of 12). It drives the REAL
     adaptive engine, so the demo, the sample-learner button, the tests, and
     the demo video all show identical, reproducible behaviour. Returns the
     step list (optionIndex refers to the question's original option order)
     plus the resulting final state. Pure: inputs are not mutated. */
  var DEMO_TARGET_MISCONCEPTIONS = [
    'feedback-always-stabilizes', 'stability-means-no-oscillation',
    'pole-distance-only', 'integral-always-fixes',
    'gain-phase-margin-swap', 'overshoot-damping-inverse'
  ];

  function demoScript(questions, topics) {
    var state = createState();
    var hitCounts = {}, wrongTotal = 0, steps = [];
    for (var i = 0; i < state.session.target; i++) {
      var q = selectNextQuestion(state, questions, topics);
      if (!q) break;
      var wrongIdx = -1, correctIdx = -1;
      q.options.forEach(function (opt, idx) {
        if (opt.misconception === null) correctIdx = idx;
        if (DEMO_TARGET_MISCONCEPTIONS.indexOf(opt.misconception) !== -1 &&
            (hitCounts[opt.misconception] || 0) < 2 && wrongIdx === -1) {
          wrongIdx = idx;
        }
      });
      var chosen;
      if (wrongIdx !== -1 && wrongTotal < 7) {
        chosen = wrongIdx;
        hitCounts[q.options[chosen].misconception] =
          (hitCounts[q.options[chosen].misconception] || 0) + 1;
        wrongTotal += 1;
      } else {
        chosen = correctIdx;
      }
      var weightsBefore = topicWeights(state, topics).normalized;
      var result = recordAnswer(state, q, chosen);
      steps.push({
        step: i + 1, questionId: q.id, topic: q.topic,
        difficulty: q.difficulty, optionIndex: chosen,
        correct: result.correct, misconceptionId: result.misconceptionId,
        topicWeightBefore: weightsBefore[q.topic]
      });
    }
    return { steps: steps, state: state };
  }

  /* ---- Report export ----------------------------------------------------- */

  function exportReportMarkdown(state, topics, misconceptions, dateStr) {
    var stats = overallStats(state);
    var profile = misconceptionProfile(state, misconceptions);
    var tProfile = topicProfile(state, topics);
    var path = learningPath(state, misconceptions);
    var lines = [];
    lines.push('# ControlWise — Misconception Diagnostic Report');
    lines.push('');
    lines.push('Generated: ' + (dateStr || new Date().toISOString()));
    lines.push('Questions answered: ' + stats.total +
      ' · Correct: ' + stats.correct +
      (stats.accuracy === null ? '' : ' · Accuracy: ' + Math.round(stats.accuracy * 100) + '%'));
    lines.push('');
    lines.push('## Topic mastery');
    lines.push('');
    lines.push('| Topic | Attempts | Accuracy | Mastery estimate |');
    lines.push('|---|---|---|---|');
    tProfile.forEach(function (t) {
      lines.push('| ' + t.name + ' | ' + t.attempts + ' | ' +
        (t.accuracy === null ? '—' : Math.round(t.accuracy * 100) + '%') + ' | ' +
        Math.round(t.mastery * 100) + '% |');
    });
    lines.push('');
    lines.push('## Misconception profile (strongest evidence first)');
    lines.push('');
    var flagged = profile.filter(function (r) { return r.hits > 0; });
    if (!flagged.length) lines.push('No misconception detected yet — answer more diagnostic questions.');
    flagged.forEach(function (r) {
      lines.push('- **' + r.name + '** — level: ' + r.level +
        ', chosen ' + r.hits + ' of ' + r.exposures + ' exposures' +
        ' (strength ' + Math.round(r.strength * 100) + '%, confidence ' +
        Math.round(r.confidence * 100) + '%)');
      lines.push('  - ' + r.summary);
    });
    lines.push('');
    lines.push('## Recommended learning path');
    lines.push('');
    if (!path.length) lines.push('No targeted lessons yet.');
    path.forEach(function (s) {
      lines.push(s.step + '. ' + s.lessonTitle + ' (' + s.level + (s.completed ? ', completed' : '') + ')');
    });
    lines.push('');
    lines.push('---');
    lines.push('Generated locally by ControlWise. No data left this device.');
    return lines.join('\n');
  }

  return {
    createState: createState,
    recordAnswer: recordAnswer,
    topicMastery: topicMastery,
    topicWeights: topicWeights,
    selectNextQuestion: selectNextQuestion,
    misconceptionProfile: misconceptionProfile,
    topicProfile: topicProfile,
    learningPath: learningPath,
    overallStats: overallStats,
    stepResponseSecondOrder: stepResponseSecondOrder,
    pidStepResponse: pidStepResponse,
    bankStats: bankStats,
    demoScript: demoScript,
    DEMO_TARGET_MISCONCEPTIONS: DEMO_TARGET_MISCONCEPTIONS,
    exportReportMarkdown: exportReportMarkdown
  };
});
