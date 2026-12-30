(function () {
  'use strict';

  var THEME_KEY = 'cadence_theme_v1';
  var PLAN_KEY = 'cadence_trial_plan_v1';
  var DEPT_KEY = 'cadence_dept_filter_v1';
  var VALID_THEMES = ['ivory', 'ebony', 'walnut'];

  function applyTheme(theme) {
    var t = VALID_THEMES.indexOf(theme) !== -1 ? theme : 'ivory';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    document.querySelectorAll('[data-theme-set]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-theme-set') === t ? 'true' : 'false');
    });
  }

  function initThemes() {
    var saved = 'ivory';
    try {
      saved = localStorage.getItem(THEME_KEY) || document.documentElement.getAttribute('data-theme') || 'ivory';
    } catch (e) {
      saved = document.documentElement.getAttribute('data-theme') || 'ivory';
    }
    applyTheme(saved);
    document.querySelectorAll('[data-theme-set]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(btn.getAttribute('data-theme-set'));
      });
    });
  }

  /* Standalone 3-View Switcher (active only in demo_standalone.html) */
  function switchStandaloneView(viewName) {
    var views = document.querySelectorAll('.spa-view');
    if (!views.length) return false;
    views.forEach(function (v) {
      v.hidden = v.getAttribute('data-view') !== viewName;
    });
    document.querySelectorAll('[data-goto-view]').forEach(function (el) {
      if (el.classList.contains('nav-tab')) {
        el.setAttribute('aria-current', el.getAttribute('data-goto-view') === viewName ? 'page' : 'false');
      }
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (viewName === 'trial') loadCarriedPlanIntoTrial();
    return true;
  }

  function initStandaloneNav() {
    var views = document.querySelectorAll('.spa-view');
    if (!views.length) return;
    document.querySelectorAll('[data-goto-view]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var target = el.getAttribute('data-goto-view');
        var dept = el.getAttribute('data-dept-jump');
        if (dept) {
          try { localStorage.setItem(DEPT_KEY, dept); } catch (err) {}
          applyCourseFilter(dept);
        }
        switchStandaloneView(target);
      });
    });
  }

  /* Mobile Drawer */
  function initMobileDrawer() {
    var openBtn = document.getElementById('mobileMenuOpen');
    var closeBtn = document.getElementById('mobileMenuClose');
    var drawer = document.getElementById('mobileDrawer');
    if (!openBtn || !closeBtn || !drawer) return;

    function setOpen(isOpen) {
      drawer.classList.toggle('is-open', isOpen);
      drawer.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
      openBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }

    openBtn.addEventListener('click', function () { setOpen(true); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    drawer.addEventListener('click', function (e) { if (e.target === drawer) setOpen(false); });
    drawer.querySelectorAll('a, button.nav-tab').forEach(function (el) {
      el.addEventListener('click', function () { setOpen(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
    });
  }

  /* Page 1: Interactive Acoustic Reference Pitch & Metronome Bench */
  function initTunerBench() {
    var pitchBtns = document.querySelectorAll('[data-pitch-hz]');
    var metroBtn = document.getElementById('metroToggle');
    var readout = document.getElementById('tunerReadout');
    if (!readout) return;

    var audioCtx = null;
    var metroTimer = null;
    var beatCount = 0;

    function playTone(freq, dur) {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.14, audioCtx.currentTime + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dur);
      } catch (e) {
        /* graceful silent visual fallback */
      }
    }

    pitchBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var hz = parseFloat(btn.getAttribute('data-pitch-hz'));
        var note = btn.getAttribute('data-pitch-note');
        pitchBtns.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
        readout.textContent = 'Reference Tone: ' + note + ' (' + hz + ' Hz)';
        playTone(hz, 0.75);
      });
    });

    if (metroBtn) {
      metroBtn.addEventListener('click', function () {
        if (metroTimer) {
          clearInterval(metroTimer);
          metroTimer = null;
          metroBtn.setAttribute('aria-pressed', 'false');
          metroBtn.textContent = '88 BPM Pulse';
          readout.textContent = 'Metronome Stopped · Ready';
          return;
        }
        beatCount = 0;
        metroBtn.setAttribute('aria-pressed', 'true');
        metroBtn.textContent = 'Stop 88 BPM';
        var tick = function () {
          beatCount = (beatCount % 4) + 1;
          readout.textContent = '88 BPM · Beat ' + beatCount + ' / 4';
          playTone(beatCount === 1 ? 880 : 660, 0.06);
        };
        tick();
        metroTimer = setInterval(tick, Math.round(60000 / 88));
      });
    }

    /* Department quick-jump storage */
    document.querySelectorAll('[data-dept-jump]').forEach(function (link) {
      link.addEventListener('click', function () {
        try { localStorage.setItem(DEPT_KEY, link.getAttribute('data-dept-jump')); } catch (e) {}
      });
    });
  }

  /* Page 2: Interactive Curriculum, Level & Weekly Practice Planner */
  var INSTRUMENTS = {
    piano: { label: 'Classical & Jazz Piano', faculty: 'Dr. Clara Lindholm (Piano)', suite: 'Suite 3A · Steinway B' },
    strings: { label: 'Violin & Cello', faculty: 'Mateo Alvarez (Strings)', suite: 'Suite 3C · Chamber Room' },
    guitar: { label: 'Acoustic & Classical Guitar', faculty: 'Hannah Okafor (Voice & Guitar)', suite: 'Suite 3B · Cedar Studio' },
    voice: { label: 'Contemporary & Classical Voice', faculty: 'Hannah Okafor (Voice & Guitar)', suite: 'Suite 3D · Vocal Booth' },
    theory: { label: 'Music Theory & Composition', faculty: 'Kenji Sato (Theory & Prod.)', suite: 'Suite 3E · Manuscript Lab' }
  };

  var LEVELS = {
    beginner: { label: 'First-Time Beginner (0 yrs)', trackSuffix: 'Foundations Track', milestone: 'Read two-hand notation cleanly and perform 2 complete pieces at our seasonal studio recital.' },
    developing: { label: 'Developing (1–2 yrs)', trackSuffix: 'Core Repertoire Track', milestone: 'Build fluent sight-reading, dynamic phrasing, and intermediate scale velocity across 4 keys.' },
    intermediate: { label: 'Intermediate (3–5 yrs)', trackSuffix: 'Conservatory Performance Track', milestone: 'Master 3 contrasting concert works with expressive pedaling, articulation, and chamber sync.' },
    audition: { label: 'Audition / Grade 6–8 Prep', trackSuffix: 'Exam & Audition Intensive', milestone: 'Complete mock jury adjudication, sight-reading drills, and graded repertoire certification.' }
  };

  var GOALS = {
    enjoyment: { label: 'Personal Enjoyment', split: [25, 55, 20] },
    exam: { label: 'ABRSM / RCM Exam', split: [35, 40, 25] },
    audition: { label: 'College Audition', split: [40, 45, 15] },
    stage: { label: 'Songwriting & Stage', split: [20, 50, 30] }
  };

  var CADENCES = {
    30: { label: '30 min / week', tuition: 165, summary: '4 × 30-min private lessons' },
    45: { label: '45 min / week', tuition: 225, summary: '4 × 45-min private lessons + practice room' },
    60: { label: '60 min / week', tuition: 280, summary: '4 × 60-min private lessons + chamber lab' }
  };

  var planState = {
    instrument: 'piano',
    level: 'developing',
    goal: 'exam',
    cadence: '45',
    daily: 35
  };

  var currentPlanPayload = null;

  function updatePlanner() {
    var inst = INSTRUMENTS[planState.instrument];
    var lvl = LEVELS[planState.level];
    var goal = GOALS[planState.goal];
    var cad = CADENCES[planState.cadence];
    if (!inst || !lvl || !goal || !cad) return;

    var daily = parseInt(planState.daily, 10) || 35;
    var techMin = Math.round(daily * (goal.split[0] / 100));
    var repMin = Math.round(daily * (goal.split[1] / 100));
    var earMin = Math.max(5, daily - techMin - repMin);

    var trackTitle = inst.label + ' — ' + lvl.trackSuffix;
    var tuitionText = '$' + cad.tuition + ' / month (' + cad.summary + ')';
    var splitSummary = techMin + 'm Technique · ' + repMin + 'm Repertoire · ' + earMin + 'm Ear & Theory';

    currentPlanPayload = {
      source: 'Curriculum Planner',
      track: trackTitle,
      level: lvl.label + ' · ' + goal.label,
      faculty: inst.faculty,
      tuition: tuitionText,
      practice: daily + ' min/day (' + splitSummary + ')',
      suite: inst.suite
    };

    var elTrack = document.getElementById('planTrackTitle');
    var elTuition = document.getElementById('planTuition');
    var elFaculty = document.getElementById('planFaculty');
    var elSuite = document.getElementById('planSuite');
    var elMilestone = document.getElementById('planMilestone');
    var elTech = document.getElementById('splitTechMin');
    var elRep = document.getElementById('splitRepMin');
    var elEar = document.getElementById('splitEarMin');
    var segTech = document.getElementById('segTech');
    var segRep = document.getElementById('segRep');
    var segEar = document.getElementById('segEar');

    if (elTrack) elTrack.textContent = trackTitle;
    if (elTuition) elTuition.textContent = tuitionText;
    if (elFaculty) elFaculty.textContent = inst.faculty;
    if (elSuite) elSuite.textContent = inst.suite;
    if (elMilestone) elMilestone.textContent = lvl.milestone;
    if (elTech) elTech.textContent = techMin + ' min';
    if (elRep) elRep.textContent = repMin + ' min';
    if (elEar) elEar.textContent = earMin + ' min';
    if (segTech) segTech.style.width = goal.split[0] + '%';
    if (segRep) segRep.style.width = goal.split[1] + '%';
    if (segEar) segEar.style.width = goal.split[2] + '%';
  }

  function applyCourseFilter(cat) {
    var filters = document.querySelectorAll('[data-course-filter]');
    var cards = document.querySelectorAll('[data-course-dept]');
    var countEl = document.getElementById('courseCount');
    if (!filters.length || !cards.length) return;
    var activeCat = cat || 'all';
    filters.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-course-filter') === activeCat ? 'true' : 'false');
    });
    var visible = 0;
    cards.forEach(function (card) {
      var match = activeCat === 'all' || card.getAttribute('data-course-dept') === activeCat;
      card.hidden = !match;
      if (match) visible += 1;
    });
    if (countEl) {
      countEl.textContent = 'Showing ' + visible + ' of ' + cards.length + ' conservatory programs';
    }
  }

  function savePlanAndGoTrial(payload) {
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(payload)); } catch (e) {}
    if (!switchStandaloneView('trial')) {
      window.location.href = 'trial.html';
    }
  }

  function initPlannerAndCatalog() {
    var groups = [
      ['data-plan-inst', 'instrument'],
      ['data-plan-level', 'level'],
      ['data-plan-goal', 'goal'],
      ['data-plan-cadence', 'cadence'],
      ['data-plan-daily', 'daily']
    ];
    groups.forEach(function (pair) {
      var attr = pair[0];
      var key = pair[1];
      var btns = document.querySelectorAll('[' + attr + ']');
      btns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          planState[key] = btn.getAttribute(attr);
          btns.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
          updatePlanner();
        });
      });
    });
    if (document.getElementById('planTrackTitle')) {
      updatePlanner();
    }

    var carryBtn = document.getElementById('carryPlanBtn');
    if (carryBtn) {
      carryBtn.addEventListener('click', function () {
        if (currentPlanPayload) savePlanAndGoTrial(currentPlanPayload);
      });
    }

    /* Course Filters */
    var filters = document.querySelectorAll('[data-course-filter]');
    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyCourseFilter(btn.getAttribute('data-course-filter'));
      });
    });

    try {
      var savedDept = localStorage.getItem(DEPT_KEY);
      if (savedDept && document.querySelector('[data-course-filter="' + savedDept + '"]')) {
        applyCourseFilter(savedDept);
        localStorage.removeItem(DEPT_KEY);
      }
    } catch (e) {}

    /* Course Select for Trial */
    document.querySelectorAll('[data-select-course]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        savePlanAndGoTrial({
          source: 'Course Catalog (' + btn.getAttribute('data-select-course') + ')',
          track: btn.getAttribute('data-course-title'),
          level: btn.getAttribute('data-course-level'),
          faculty: btn.getAttribute('data-course-faculty'),
          tuition: btn.getAttribute('data-course-tuition'),
          practice: 'Custom faculty practice sheet assigned at trial',
          suite: btn.getAttribute('data-course-suite')
        });
      });
    });
  }

  /* Page 3: Cross-Page Trial Scheduler & Faculty Roster */
  function loadCarriedPlanIntoTrial() {
    var elSrc = document.getElementById('trialSource');
    var elTrack = document.getElementById('trialTrack');
    var elLevel = document.getElementById('trialLevel');
    var elTuition = document.getElementById('trialTuition');
    var elPractice = document.getElementById('trialPractice');
    var elSuite = document.getElementById('trialSuite');
    var elFacultySel = document.getElementById('trialFaculty');
    if (!elTrack) return;

    var payload = null;
    try {
      var raw = localStorage.getItem(PLAN_KEY);
      if (raw) payload = JSON.parse(raw);
    } catch (e) {}

    if (payload) {
      if (elSrc) elSrc.textContent = payload.source || 'Curriculum Planner';
      elTrack.textContent = payload.track || 'Open Instrument Trial';
      if (elLevel) elLevel.textContent = payload.level || 'Evaluated at Trial';
      if (elTuition) elTuition.textContent = payload.tuition || '$35 Trial (credited to Month 1)';
      if (elPractice) elPractice.textContent = payload.practice || 'Tailored daily split';
      if (elSuite) elSuite.textContent = payload.suite || 'Suite 3A · Steinway B';
      if (elFacultySel && payload.faculty) {
        for (var i = 0; i < elFacultySel.options.length; i++) {
          if (elFacultySel.options[i].value === payload.faculty) {
            elFacultySel.selectedIndex = i;
            break;
          }
        }
      }
    }
  }

  function initTrialDesk() {
    loadCarriedPlanIntoTrial();

    var resetBtn = document.getElementById('resetTrialBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        try { localStorage.removeItem(PLAN_KEY); } catch (e) {}
        document.getElementById('trialSource').textContent = 'Direct Trial Inquiry';
        document.getElementById('trialTrack').textContent = '45-Min Multi-Instrument Diagnostic';
        document.getElementById('trialLevel').textContent = 'All Ages & Levels';
        document.getElementById('trialTuition').textContent = '$35 Trial Fee (credited to enrollment)';
        document.getElementById('trialPractice').textContent = 'Custom plan built with faculty';
        document.getElementById('trialSuite').textContent = 'Assigned upon confirmation';
      });
    }

    document.querySelectorAll('[data-assign-faculty]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var fac = btn.getAttribute('data-assign-faculty');
        var sel = document.getElementById('trialFaculty');
        if (sel) {
          for (var i = 0; i < sel.options.length; i++) {
            if (sel.options[i].value === fac) {
              sel.selectedIndex = i;
              break;
            }
          }
        }
        var desk = document.getElementById('trialDesk');
        if (desk) desk.scrollIntoView({ behavior: 'smooth' });
      });
    });

    var form = document.getElementById('trialForm');
    var status = document.getElementById('trialStatus');
    if (!form || !status) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (document.getElementById('studentName').value || '').trim();
      var email = (document.getElementById('studentEmail').value || '').trim();
      var age = document.getElementById('studentAge').value;
      var faculty = document.getElementById('trialFaculty').value;
      var slot = document.getElementById('trialSlot').value;
      var track = document.getElementById('trialTrack').textContent;
      var suite = document.getElementById('trialSuite').textContent;

      status.className = 'form-status is-visible';
      if (name.length < 2 || email.indexOf('@') === -1) {
        status.classList.add('form-status--error');
        status.innerHTML = '<strong>Please complete required fields:</strong> Provide the student name and a valid email address so we can send your suite confirmation.';
        return;
      }

      var hash = 0;
      var seed = name + email + faculty + track;
      for (var i = 0; i < seed.length; i++) {
        hash = ((hash << 5) - hash) + seed.charCodeAt(i);
        hash |= 0;
      }
      var ref = 'CD-' + (1000 + (Math.abs(hash) % 9000));
      status.classList.add('form-status--success');
      status.innerHTML =
        '<strong>45-Minute Trial Lesson Reserved</strong><br>' +
        'Student: <strong>' + name.replace(/</g, '&lt;') + '</strong> (' + age + ') · Program: <em>' + track + '</em><br>' +
        'Faculty: <strong>' + faculty + '</strong> · Slot: ' + slot + ' · Room: ' + suite + '<br>' +
        'Confirmation sent to <strong>' + email.replace(/</g, '&lt;') + '</strong> ($35 trial credit applies toward Month 1 tuition).<br>' +
        '<span class="ref-badge">' + ref + '</span>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initThemes();
    initMobileDrawer();
    initStandaloneNav();
    initTunerBench();
    initPlannerAndCatalog();
    initTrialDesk();
  });
})();
