/* ControlWise UI layer. All diagnosis/adaptation/simulation math lives in
   engine.js (unit-tested under Node); this file only renders and persists. */
(function () {
  'use strict';
  var Data = window.ControlWiseData;
  var Engine = window.ControlWiseEngine;
  var TOPICS = Data.TOPICS, MISCS = Data.MISCONCEPTIONS, QUESTIONS = Data.QUESTIONS;
  var STORAGE_KEY = 'controlwise.v1';

  var topicById = {}, miscById = {};
  TOPICS.forEach(function (t) { topicById[t.id] = t; });
  MISCS.forEach(function (m) { miscById[m.id] = m; });

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pct(x) { return x === null || x === undefined ? '—' : Math.round(x * 100) + '%'; }

  /* ---------- state & persistence ---------- */
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Engine.createState();
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.answers)) return Engine.createState();
      return parsed;
    } catch (e) { return Engine.createState(); }
  }
  var state = loadState();
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  /* ---------- view switching ---------- */
  function showView(name) {
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.view === name);
    });
    document.querySelectorAll('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + name);
    });
    if (name === 'profile') renderProfile();
    if (name === 'learn') renderLearn();
    if (name === 'simulate') { drawPoleSim(); drawPidSim(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      if (demoActive && !demoNavigating) stopDemo(false);
      showView(tab.dataset.view);
    });
  });

  /* ---------- dashboard ---------- */
  function renderDashboard() {
    var bank = Engine.bankStats(QUESTIONS, TOPICS, MISCS);
    $('bank-badges').innerHTML =
      '<li><b>' + bank.questionCount + '</b> diagnostic questions</li>' +
      '<li><b>' + bank.misconceptionCount + '</b> named misconceptions</li>' +
      '<li><b>' + bank.topicCount + '</b> topics</li>' +
      '<li><b>' + bank.taggedDistractorCount + '/' + bank.distractorCount + '</b> distractors tagged</li>' +
      '<li><b>' + bank.sessionTarget + '</b>-question adaptive session</li>';
    var stats = Engine.overallStats(state);
    var flagged = Engine.misconceptionProfile(state, MISCS).filter(function (r) { return r.hits > 0; });
    $('hero-stats').innerHTML =
      stat(stats.total, 'Questions answered') +
      stat(pct(stats.accuracy), 'Accuracy') +
      stat(flagged.length, 'Misconceptions flagged') +
      stat(state.completedLessons.length + ' / ' + MISCS.length, 'Lessons completed');
    function stat(v, label) {
      return '<div class="stat"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';
    }
    var weights = Engine.topicWeights(state, TOPICS).normalized;
    $('topic-cards').innerHTML = Engine.topicProfile(state, TOPICS).map(function (t) {
      var topic = topicById[t.id];
      return '<div class="topic-card" style="border-top-color:' + t.color + '">' +
        '<h3>' + esc(t.name) + '</h3><p class="muted">' + esc(topic.blurb) + '</p>' +
        '<div class="mastery" style="color:' + t.color + '">' + pct(t.mastery) + '</div>' +
        '<div class="mini-track"><div class="mini-fill" style="width:' + Math.round(t.mastery * 100) +
        '%;background:' + t.color + '"></div></div>' +
        '<p class="bar-meta">' + t.attempts + ' answered · accuracy ' + pct(t.accuracy) +
        ' · adaptive focus ' + pct(weights[t.id]) + '</p></div>';
    }).join('');
  }

  /* ---------- quiz ---------- */
  var demoActive = false;
  var currentQuestion = null;
  var currentOptions = [];
  var answeredCurrent = false;

  function shuffledOptions(question) {
    // Deterministic shuffle seeded by question id + answer count, so the
    // correct answer position is not learnable from the data file order.
    var seed = state.answers.length + 7;
    question.id.split('').forEach(function (c) { seed = (seed * 31 + c.charCodeAt(0)) % 9973; });
    var opts = question.options.slice();
    for (var i = opts.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      var j = seed % (i + 1);
      var tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
    }
    return opts;
  }

  function startQuiz() {
    var stats = Engine.overallStats(state);
    if (stats.sessionComplete) {
      state.session = { target: 12, answeredIds: [], startedAt: null };
      save();
    }
    $('quiz-area').classList.remove('hidden');
    nextQuestion();
    $('quiz-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function nextQuestion() {
    var q = Engine.selectNextQuestion(state, QUESTIONS, TOPICS);
    if (!q) return;
    renderQuestion(q);
  }

  function renderQuestion(q) {
    currentQuestion = q;
    answeredCurrent = false;
    currentOptions = shuffledOptions(currentQuestion);
    var topic = topicById[currentQuestion.topic];
    var weights = Engine.topicWeights(state, TOPICS).normalized;
    var stats = Engine.overallStats(state);

    $('quiz-topic').textContent = topic.name;
    $('quiz-topic').style.background = topic.color + '22';
    $('quiz-topic').style.color = topic.color;
    $('quiz-difficulty').textContent = 'Difficulty ' + '●'.repeat(currentQuestion.difficulty) +
      '○'.repeat(3 - currentQuestion.difficulty);
    $('quiz-count').textContent = 'Question ' + Math.min(stats.sessionDone + 1, stats.sessionTarget) +
      ' of ' + stats.sessionTarget;
    $('quiz-progress-bar').style.width = (stats.sessionDone / stats.sessionTarget * 100) + '%';
    $('adaptive-note').textContent = state.answers.length === 0
      ? 'Adaptive engine: starting broad across all 6 topics, then focusing where your answers point.'
      : 'Adaptive engine: ' + topic.short + ' currently carries ' + pct(weights[topic.id]) +
        ' of the sampling weight (your mastery there: ' + pct(Engine.topicMastery(state, topic.id)) + ').';
    $('certainty').value='Unspecified';$('certainty').disabled=false;
    $('quiz-prompt').textContent = currentQuestion.prompt;
    $('quiz-feedback').className = 'feedback hidden';
    $('btn-next').classList.add('hidden');
    $('btn-finish').classList.add('hidden');

    $('quiz-options').innerHTML = currentOptions.map(function (opt, i) {
      return '<button class="option" data-index="' + i + '"><span class="letter">' +
        'ABCD'[i] + '</span><span>' + esc(opt.text) + '</span></button>';
    }).join('');
    document.querySelectorAll('.option').forEach(function (btn) {
      btn.addEventListener('click', function () { answerCurrent(parseInt(btn.dataset.index, 10)); });
    });
  }

  function answerCurrent(index, fromDemo) {
    if (answeredCurrent || !currentQuestion) return;
    if (demoActive && !fromDemo) return; // guided demo drives itself
    answeredCurrent = true;
    // Record against a question object whose options match the displayed order.
    var displayQuestion = {
      id: currentQuestion.id, topic: currentQuestion.topic,
      difficulty: currentQuestion.difficulty, options: currentOptions
    };
    var result = Engine.recordAnswer(state, displayQuestion, index);
    var attempt = state.answers[state.answers.length-1];
    attempt.firstAttempt = !state.answers.slice(0,-1).some(a=>a.qId===attempt.qId);
    attempt.confidence = $('certainty').value;
    $('certainty').disabled = true;
    save();

    document.querySelectorAll('.option').forEach(function (btn, i) {
      btn.disabled = true;
      if (currentOptions[i].misconception === null) btn.classList.add('correct');
      else if (i === index) btn.classList.add('wrong');
    });

    var fb = $('quiz-feedback');
    if (result.correct) {
      fb.className = 'feedback good';
      fb.innerHTML = '<h4>✓ Correct</h4><p>' + esc(result.why) + '</p>';
    } else {
      var misc = miscById[result.misconceptionId];
      fb.className = 'feedback bad';
      fb.innerHTML = '<h4>✗ Not quite — and that tells us something</h4>' +
        '<p>' + esc(result.why) + '</p>' +
        '<p class="diagnosis">Diagnosed misconception: ' + esc(misc.name) + '</p>' +
        '<p class="muted">' + esc(misc.summary) + ' A targeted lesson (“' +
        esc(misc.lesson.title) + '”) has been added to your learning path.</p>';
    }

    var stats = Engine.overallStats(state);
    $('quiz-progress-bar').style.width = (stats.sessionDone / stats.sessionTarget * 100) + '%';
    $('quiz-count').textContent = stats.sessionDone + ' of ' + stats.sessionTarget + ' answered';
    if (!demoActive) {
      if (stats.sessionComplete) $('btn-finish').classList.remove('hidden');
      else $('btn-next').classList.remove('hidden');
    }
    renderDashboard();
  }

  $('btn-start').addEventListener('click', function () { stopDemo(false); $('demo-banner').classList.add('hidden'); startQuiz(); });
  $('btn-next').addEventListener('click', nextQuestion);
  $('btn-finish').addEventListener('click', function () { showView('profile'); });
  $('btn-reset').addEventListener('click', function () {
    if (!window.confirm('Reset all ControlWise progress stored in this browser?')) return;
    stopDemo(false); $('demo-banner').classList.add('hidden');
    state = Engine.createState();
    save();
    $('quiz-area').classList.add('hidden');
    renderDashboard(); renderProfile(); renderLearn();
  });

  /* Sample learner: the engine's deterministic demo script (5/12 correct,
     7 diagnosed wrong answers) — same data the tests and demo video use. */
  $('btn-demo').addEventListener('click', function () {
    stopDemo(false);
    state = Engine.demoScript(QUESTIONS, TOPICS).state;
    save();
    renderDashboard();
    showView('profile');
  });

  /* ---------- guided demo (one click, ~40 s, fully automatic) ----------
     A scripted sample learner walks the real flow: wrong answer -> named
     misconception -> adaptive re-weighting -> profile -> learning path.
     First 4 questions are shown in full; the remaining 8 fast-forward.
     Stopping restores the learner's previous progress. */
  var demoTimers = [];
  var demoBackup = null;
  var demoNavigating = false;

  function demoCaption(text, frac) {
    $('demo-caption').textContent = text;
    $('demo-progress-fill').style.width = Math.round(frac * 100) + '%';
  }
  function demoLater(ms, fn) { demoTimers.push(setTimeout(fn, ms)); }
  function demoShowView(name) {
    demoNavigating = true;
    showView(name);
    demoNavigating = false;
  }
  function stopDemo(restore) {
    demoTimers.forEach(clearTimeout);
    demoTimers = [];
    if (!demoActive) return;
    demoActive = false;
    $('demo-banner').classList.add('hidden');
    if (restore && demoBackup) {
      state = demoBackup;
      save();
      renderDashboard(); renderProfile(); renderLearn();
    }
    demoBackup = null;
  }

  function startGuidedDemo() {
    stopDemo(false);
    demoBackup = state;
    demoActive = true;
    state = Engine.createState();
    save();
    renderDashboard();
    var script = Engine.demoScript(QUESTIONS, TOPICS).steps;
    var byId = {};
    QUESTIONS.forEach(function (q) { byId[q.id] = q; });
    $('demo-banner').classList.remove('hidden');
    $('btn-demo-stop').textContent = 'Stop demo';
    demoShowView('diagnose');
    $('quiz-area').classList.remove('hidden');
    demoCaption('Guided demo: meet Maya, a sample learner. Watch what her wrong answers reveal…', 0.02);

    var DETAILED = 4;
    var t = 1600;
    script.slice(0, DETAILED).forEach(function (step, i) {
      var q = byId[step.questionId];
      demoLater(t, function () {
        renderQuestion(q);
        $('quiz-area').scrollIntoView({ behavior: 'smooth', block: 'start' });
        demoCaption('Question ' + step.step + ' of 12 · ' + topicById[step.topic].name +
          ' — Maya answers…', 0.05 + i * 0.13);
      });
      demoLater(t + 1700, function () {
        var pick = currentOptions.indexOf(q.options[step.optionIndex]);
        document.querySelectorAll('.option').forEach(function (btn, j) {
          if (j === pick) btn.classList.add('demo-pick');
        });
        demoCaption('Maya picks ' + 'ABCD'[pick] + '…', 0.09 + i * 0.13);
      });
      demoLater(t + 2600, function () {
        var pick = currentOptions.indexOf(q.options[step.optionIndex]);
        answerCurrent(pick, true);
        demoCaption(step.correct
          ? 'Correct — and the engine notes which misconceptions she just rejected.'
          : 'Wrong — but diagnosed: ' + miscById[step.misconceptionId].name +
            '. A targeted lesson is queued, and sampling re-weights toward her weak topics.',
          0.14 + i * 0.13);
      });
      t += 5600;
    });

    demoLater(t, function () {
      demoCaption('Fast-forwarding questions 5–12: adaptation keeps all 6 topics in play while focusing where Maya errs…', 0.6);
      script.slice(DETAILED).forEach(function (step) {
        Engine.recordAnswer(state, byId[step.questionId], step.optionIndex);
      });
      save();
      renderDashboard();
    });
    demoLater(t + 2400, function () {
      demoShowView('profile');
      var flagged = Engine.misconceptionProfile(state, MISCS).filter(function (r) { return r.hits > 0; });
      demoCaption('12 questions, 5 correct — but the real result is this profile: ' +
        flagged.length + ' misconceptions flagged with evidence and confidence. Strongest: ' +
        flagged[0].name + '.', 0.78);
    });
    demoLater(t + 6800, function () {
      demoShowView('learn');
      demoCaption('The profile becomes a learning path, ordered by evidence — each card attacks one mental model: the correct idea, why the trap feels right, a 30-second self-check.', 0.92);
    });
    demoLater(t + 11200, function () {
      demoCaption('Demo complete. Explore Maya\'s profile, lessons, and the Simulate lab — or press Start to run your own diagnosis. (Her data stays loaded; Reset clears it.)', 1);
      demoActive = false;
      demoBackup = null;
      $('btn-demo-stop').textContent = 'Close';
    });
  }
  $('btn-guided-demo').addEventListener('click', startGuidedDemo);
  $('btn-demo-stop').addEventListener('click', function () {
    if (demoActive) { stopDemo(true); demoShowView('diagnose'); }
    else $('demo-banner').classList.add('hidden');
    $('btn-demo-stop').textContent = 'Stop demo';
  });

  /* ---------- profile ---------- */
  function renderProfile() {
    var stats = Engine.overallStats(state);
    var profile = Engine.misconceptionProfile(state, MISCS);
    var flagged = profile.filter(function (r) { return r.hits > 0; });

    $('profile-summary').innerHTML = stats.total === 0
      ? '<div class="empty-state">No answers yet. Run a diagnosis (or load the sample learner) to build your profile.</div>'
      : '<p><strong>' + stats.total + '</strong> questions answered · accuracy <strong>' +
        pct(stats.accuracy) + '</strong> · <strong>' + flagged.length +
        '</strong> misconception(s) flagged. ' +
        (flagged.length ? 'Strongest signal: <strong>' + esc(flagged[0].name) + '</strong>.' : 'No misconception detected so far — nice.') +
        '</p>';

    drawRadar(Engine.topicProfile(state, TOPICS));

    $('topic-bars').innerHTML = Engine.topicProfile(state, TOPICS).map(function (t) {
      return '<div class="bar-row"><div class="bar-label"><b>' + esc(t.short) + '</b><span>' +
        pct(t.mastery) + ' mastery</span></div><div class="bar-track"><div class="bar-fill" style="width:' +
        Math.round(t.mastery * 100) + '%;background:' + t.color + '"></div></div>' +
        '<div class="bar-meta">' + t.correct + '/' + t.attempts + ' correct</div></div>';
    }).join('');

    $('misconception-bars').innerHTML = profile.map(function (r) {
      var first = new Map();
      state.answers.forEach(a=>{if(!first.has(a.qId)) first.set(a.qId,a)});
      var evidence = Array.from(first.values()).filter(a=>a.misconceptionId===r.id);
      var grade = evidence.length>=2?'multiple items':evidence.length?'possible':'unconfirmed';
      var color = r.level === 'strong' ? '#dc2626' : r.level === 'emerging' ? '#d97706'
        : r.level === 'watch' ? '#0891b2' : '#cbd5e1';
      return '<div class="bar-row"><div class="bar-label"><b>' + esc(r.name) +
        ' <span class="level ' + r.level + '">' + grade + '</span></b>' +
        '<span>' + pct(r.score) + '</span></div>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + Math.round(r.score * 100) +
        '%;background:' + color + '"></div></div>' +
        '<div class="bar-meta">chosen ' + r.hits + ' of ' + r.exposures + ' exposures · '+evidence.length+' distinct first answers · '+evidence.filter(a=>a.confidence==='Certain').length+' high confidence · ' +
        esc(topicById[r.topic].short) + '</div></div>';
    }).join('');
  }

  function drawRadar(topicProfile) {
    var canvas = $('radar');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 52;
    ctx.clearRect(0, 0, W, H);
    var n = topicProfile.length;
    function point(i, frac) {
      var angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return [cx + R * frac * Math.cos(angle), cy + R * frac * Math.sin(angle)];
    }
    // grid rings
    [0.25, 0.5, 0.75, 1].forEach(function (frac) {
      ctx.beginPath();
      for (var i = 0; i <= n; i++) {
        var p = point(i % n, frac);
        if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = '#dbe3ee'; ctx.lineWidth = 1; ctx.stroke();
    });
    // axes + labels
    ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = '#5b6b82'; ctx.textAlign = 'center';
    topicProfile.forEach(function (t, i) {
      var outer = point(i, 1), label = point(i, 1.18);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(outer[0], outer[1]);
      ctx.strokeStyle = '#dbe3ee'; ctx.stroke();
      ctx.fillText(t.short, label[0], label[1] + 4);
    });
    // mastery polygon
    ctx.beginPath();
    topicProfile.forEach(function (t, i) {
      var p = point(i, Math.max(0.04, t.mastery));
      if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(37,99,235,.18)'; ctx.fill();
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.5; ctx.stroke();
    topicProfile.forEach(function (t, i) {
      var p = point(i, Math.max(0.04, t.mastery));
      ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = t.color; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    });
  }

  /* ---------- export ---------- */
  function download(filename, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }
  $('btn-export-md').addEventListener('click', function () {
    download('controlwise-report.md',
      Engine.exportReportMarkdown(state, TOPICS, MISCS, new Date().toISOString()),
      'text/markdown');
  });
  $('btn-export-json').addEventListener('click', function () {
    var payload = {
      exportedAt: new Date().toISOString(),
      stats: Engine.overallStats(state),
      topicProfile: Engine.topicProfile(state, TOPICS),
      misconceptionProfile: Engine.misconceptionProfile(state, MISCS),
      learningPath: Engine.learningPath(state, MISCS),
      rawState: state
    };
    download('controlwise-data.json', JSON.stringify(payload, null, 2), 'application/json');
  });

  /* ---------- learn ---------- */
  function lessonCard(misc, stepInfo) {
    var done = state.completedLessons.indexOf(misc.id) !== -1;
    return '<article class="lesson' + (done ? ' done' : '') + '">' +
      '<div class="lesson-head"><div>' +
      (stepInfo ? '<span class="step-badge">Step ' + stepInfo.step + ' · ' + esc(stepInfo.level) + '</span> ' : '') +
      '<span class="chip subtle">' + esc(topicById[misc.topic].name) + '</span>' +
      '<h3>' + esc(misc.lesson.title) + '</h3>' +
      '<p class="muted">Targets: ' + esc(misc.name) + ' — ' + esc(misc.summary) + '</p></div>' +
      '<button class="btn small" data-toggle-lesson="' + misc.id + '">' +
      (done ? '✓ Completed' : 'Mark complete') + '</button></div>' +
      '<p><strong>The correct mental model.</strong> ' + esc(misc.lesson.idea) + '</p>' +
      '<p class="trap"><strong>Why the trap feels right.</strong> ' + esc(misc.lesson.trap) + '</p>' +
      '<p class="check"><strong>30-second self-check.</strong> ' + esc(misc.lesson.check) + '</p>' +
      '</article>';
  }

  function renderLearn() {
    var path = Engine.learningPath(state, MISCS);
    $('learning-path').innerHTML = path.length === 0
      ? '<div class="empty-state">No misconceptions flagged yet — your path will appear here after a diagnosis. ' +
        'Meanwhile, browse the full lesson library below.</div>'
      : path.map(function (step) { return lessonCard(miscById[step.misconceptionId], step); }).join('');
    $('lesson-library').innerHTML = MISCS.map(function (m) {
      return '<div>' + lessonCard(m, null) + '</div>';
    }).join('');
    document.querySelectorAll('[data-toggle-lesson]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.toggleLesson;
        var idx = state.completedLessons.indexOf(id);
        if (idx === -1) state.completedLessons.push(id);
        else state.completedLessons.splice(idx, 1);
        save(); renderLearn(); renderDashboard();
      });
    });
  }

  /* ---------- simulation: draggable pole ---------- */
  var pole = { x: -1.1, y: 2.4 }; // s-plane coordinates; conjugate implied
  var SP = { xMin: -5, xMax: 2, yMin: -4, yMax: 4 };
  function spToPx(canvas, x, y) {
    return [
      (x - SP.xMin) / (SP.xMax - SP.xMin) * canvas.width,
      canvas.height - (y - SP.yMin) / (SP.yMax - SP.yMin) * canvas.height
    ];
  }
  function pxToSp(canvas, px, py) {
    return {
      x: SP.xMin + px / canvas.width * (SP.xMax - SP.xMin),
      y: SP.yMin + (canvas.height - py) / canvas.height * (SP.yMax - SP.yMin)
    };
  }

  function drawStepChart(canvas, points, tMax, color) {
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var padL = 38, padR = 12, padT = 14, padB = 30;
    var peak = Math.max.apply(null, points.map(function (p) { return p.y; }));
    var yMax = Math.min(3.2, Math.max(1.5, peak * 1.12));
    var yMin = -0.55;
    function X(t) { return padL + (t / tMax) * (W - padL - padR); }
    function Y(y) { return padT + (yMax - y) / (yMax - yMin) * (H - padT - padB); }
    ctx.clearRect(0, 0, W, H);
    ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#5b6b82';
    // gridlines + y labels
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach(function (gy) {
      if (gy > yMax) return;
      ctx.beginPath(); ctx.moveTo(padL, Y(gy)); ctx.lineTo(W - padR, Y(gy));
      ctx.strokeStyle = gy === 1 ? '#94a3b8' : '#e6edf6';
      ctx.setLineDash(gy === 1 ? [5, 4] : []); ctx.stroke(); ctx.setLineDash([]);
      ctx.textAlign = 'right'; ctx.fillText(gy.toFixed(1), padL - 6, Y(gy) + 4);
    });
    // x labels
    ctx.textAlign = 'center';
    for (var t = 0; t <= tMax; t += 2) ctx.fillText(t + 's', X(t), H - 10);
    ctx.fillText('setpoint = 1', W - padR - 34, Y(1) - 6);
    // curve
    ctx.beginPath();
    points.forEach(function (p, i) {
      var px = X(Math.min(p.t, tMax)), py = Y(Math.max(yMin, Math.min(yMax, p.y)));
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = color; ctx.lineWidth = 2.8; ctx.lineJoin = 'round'; ctx.stroke();
  }

  function drawPoleSim() {
    var canvas = $('splane');
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    // stable half-plane shading
    var origin = spToPx(canvas, 0, 0);
    ctx.fillStyle = 'rgba(5,150,105,.07)';
    ctx.fillRect(0, 0, origin[0], H);
    ctx.fillStyle = 'rgba(220,38,38,.07)';
    ctx.fillRect(origin[0], 0, W - origin[0], H);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#059669'; ctx.textAlign = 'left'; ctx.fillText('STABLE (LHP)', 10, 18);
    ctx.fillStyle = '#dc2626'; ctx.textAlign = 'right'; ctx.fillText('UNSTABLE (RHP)', W - 10, 18);
    // grid
    ctx.strokeStyle = '#e6edf6'; ctx.lineWidth = 1;
    for (var gx = Math.ceil(SP.xMin); gx <= SP.xMax; gx++) {
      var a = spToPx(canvas, gx, SP.yMin), b = spToPx(canvas, gx, SP.yMax);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    for (var gy = Math.ceil(SP.yMin); gy <= SP.yMax; gy++) {
      var c = spToPx(canvas, SP.xMin, gy), d = spToPx(canvas, SP.xMax, gy);
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    }
    // axes
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, origin[1]); ctx.lineTo(W, origin[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(origin[0], 0); ctx.lineTo(origin[0], H); ctx.stroke();
    ctx.fillStyle = '#5b6b82'; ctx.textAlign = 'left';
    ctx.fillText('Re(s) →', W - 52, origin[1] - 8);
    ctx.fillText('Im(s)', origin[0] + 8, 32);
    // constant-zeta guide lines (45°)
    ctx.strokeStyle = 'rgba(37,99,235,.25)'; ctx.setLineDash([4, 4]);
    [[-4, 4], [-4, -4]].forEach(function (end) {
      var p = spToPx(canvas, end[0], end[1]);
      ctx.beginPath(); ctx.moveTo(origin[0], origin[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(37,99,235,.7)';
    ctx.fillText('ζ = 0.707', spToPx(canvas, -3.6, 3.6)[0], spToPx(canvas, -3.6, 3.6)[1]);
    // poles (pair)
    [pole.y, -pole.y].forEach(function (y) {
      var p = spToPx(canvas, pole.x, y);
      ctx.strokeStyle = pole.x < 0 ? '#2563eb' : '#dc2626'; ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p[0] - 8, p[1] - 8); ctx.lineTo(p[0] + 8, p[1] + 8);
      ctx.moveTo(p[0] + 8, p[1] - 8); ctx.lineTo(p[0] - 8, p[1] + 8);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(p[0], p[1], 15, 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(37,99,235,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
    });

    var sigma = -pole.x, wd = Math.abs(pole.y);
    var res = Engine.stepResponseSecondOrder(sigma, wd, 8, 260);
    drawStepChart($('stepchart'), res.points, 8, res.stable ? '#2563eb' : '#dc2626');
    var status = res.stable ? 'Stable' : (res.marginal ? 'Marginally stable' : 'UNSTABLE');
    $('pole-metrics').innerHTML =
      metric(pole.x.toFixed(2) + ' ± j' + wd.toFixed(2), 'Pole pair', !res.stable) +
      metric(status, 'Stability', !res.stable) +
      metric('ζ = ' + res.zeta.toFixed(3) + ' · ωn = ' + res.wn.toFixed(2), 'Damping / natural freq') +
      metric(res.overshootPercent === null ? '— (diverges)' : res.overshootPercent.toFixed(1) + '%', 'Overshoot') +
      metric(res.peakTime === null ? '—' : res.peakTime.toFixed(2) + ' s', 'Peak time') +
      metric(res.settlingTime2pct === null ? 'never' : '≈ ' + res.settlingTime2pct.toFixed(2) + ' s', 'Settling time (2%)');
    function metric(v, label, alert) {
      return '<div class="metric' + (alert ? ' alert' : '') + '"><b>' + esc(v) + '</b><span>' + esc(label) + '</span></div>';
    }
  }

  (function initPoleDrag() {
    var canvas = $('splane');
    var dragging = false;
    function posFromEvent(e) {
      var rect = canvas.getBoundingClientRect();
      var px = (e.clientX - rect.left) * canvas.width / rect.width;
      var py = (e.clientY - rect.top) * canvas.height / rect.height;
      return pxToSp(canvas, px, py);
    }
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true; canvas.setPointerCapture(e.pointerId);
      move(e);
    });
    canvas.addEventListener('pointermove', function (e) { if (dragging) move(e); });
    canvas.addEventListener('pointerup', function () { dragging = false; });
    function move(e) {
      var p = posFromEvent(e);
      pole.x = Math.max(SP.xMin + 0.1, Math.min(SP.xMax - 0.1, p.x));
      pole.y = Math.max(0, Math.min(SP.yMax - 0.1, Math.abs(p.y)));
      drawPoleSim();
    }
    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.dataset.preset.split(',').map(Number);
        pole.x = parts[0]; pole.y = parts[1];
        drawPoleSim();
      });
    });
  })();

  /* ---------- simulation: PID ---------- */
  function drawPidSim() {
    var gains = {
      kp: parseFloat($('kp').value),
      ki: parseFloat($('ki').value),
      kd: parseFloat($('kd').value)
    };
    $('kp-val').textContent = gains.kp.toFixed(1);
    $('ki-val').textContent = gains.ki.toFixed(1);
    $('kd-val').textContent = gains.kd.toFixed(1);
    var res = Engine.pidStepResponse(gains, 10, 260);
    drawStepChart($('pidchart'), res.points, 10, res.diverged ? '#dc2626' : '#d97706');
    $('pid-metrics').innerHTML =
      '<div class="metric' + (res.diverged ? ' alert' : '') + '"><b>' +
      (res.diverged ? 'Diverges' : res.overshootPercent.toFixed(1) + '%') +
      '</b><span>Overshoot</span></div>' +
      '<div class="metric"><b>' +
      (res.steadyStateError === null ? '—' : res.steadyStateError.toFixed(3)) +
      '</b><span>Steady-state error (at 10 s)</span></div>' +
      '<div class="metric"><b>' + (gains.ki > 0 ? 'Type 1 (integrator present)' : 'Type 0 (no integrator)') +
      '</b><span>Loop type</span></div>' +
      '<div class="metric"><b>' + (gains.ki > 0 ? 'ess → 0' : 'ess = 1/(1+Kp) = ' + (1 / (1 + gains.kp)).toFixed(3)) +
      '</b><span>Theory check</span></div>';
  }
  ['kp', 'ki', 'kd'].forEach(function (id) {
    $(id).addEventListener('input', drawPidSim);
  });
  document.querySelectorAll('[data-pid]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var p = btn.dataset.pid.split(',').map(Number);
      $('kp').value = p[0]; $('ki').value = p[1]; $('kd').value = p[2];
      drawPidSim();
    });
  });

  /* ---------- init ---------- */
  renderDashboard();
  renderProfile();
  renderLearn();
  drawPoleSim();
  drawPidSim();
})();
