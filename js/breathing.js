/**
 * Guided Breathing Studio Engine
 * Supports 6 scientifically-backed breathing patterns including Physiological Sigh & Custom.
 */

export const BREATHING_PATTERNS = [
  {
    id: 'box',
    name: 'Box Breathing',
    ratio: '4 · 4 · 4 · 4',
    tag: 'Stress Reset & Focus',
    description: 'Equal four-count rhythm used to rapidly steady the nervous system and sharpen calm clarity.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Breathe in smoothly through your nose', duration: 4 },
      { key: 'hold', label: 'Hold', hint: 'Rest softly at the top of the breath', duration: 4 },
      { key: 'exhale', label: 'Exhale', hint: 'Let tension melt out of your shoulders', duration: 4 },
      { key: 'holdEmpty', label: 'Hold', hint: 'Pause in quiet stillness', duration: 4 }
    ]
  },
  {
    id: '478',
    name: '4-7-8 Tranquil',
    ratio: '4 · 7 · 8',
    tag: 'Sleep & Anxiety Relief',
    description: 'Extended exhale pattern that acts as a natural tranquilizer for a racing mind or bedtime wind-down.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Quietly draw breath in through your nose', duration: 4 },
      { key: 'hold', label: 'Hold', hint: 'Hold gently — soften your jaw', duration: 7 },
      { key: 'exhale', label: 'Exhale', hint: 'Long, slow audible sigh through your mouth', duration: 8 }
    ]
  },
  {
    id: 'sigh',
    name: 'Physiological Sigh',
    ratio: '2.5 + 1.5 · 6',
    tag: 'Fastest Panic Relief',
    description: 'Two quick inhales through the nose followed by a long sighing exhale — shown to calm stress in minutes.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'First deep breath in through your nose', duration: 2.5 },
      { key: 'inhale2', label: 'Top-Up Sip', hint: 'Short second sip of air to fill the lungs', duration: 1.5 },
      { key: 'exhale', label: 'Long Sigh', hint: 'Slow, full exhale through your mouth', duration: 6 }
    ]
  },
  {
    id: 'coherent',
    name: 'Coherent 5.5',
    ratio: '5.5 · 5.5',
    tag: 'Heart-Brain Balance',
    description: 'Resonant breathing at ~5.5 breaths per minute to harmonize heart rate variability and deep peace.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Slow, effortless belly expansion', duration: 5.5 },
      { key: 'exhale', label: 'Exhale', hint: 'Equal, unhurried release', duration: 5.5 }
    ]
  },
  {
    id: 'calm46',
    name: 'Gentle 4-6',
    ratio: '4 · 6',
    tag: 'Everyday Calm',
    description: 'Simple extended exhale that gently activates the vagus nerve — effortless for beginners.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Soft breath into the lower ribs', duration: 4 },
      { key: 'exhale', label: 'Exhale', hint: 'Longer, softer release', duration: 6 }
    ]
  },
  {
    id: 'custom',
    name: 'Custom Rhythm',
    ratio: 'Your Pace',
    tag: 'Personalized',
    description: 'Craft your own ideal inhale, hold, and exhale cadence tailored to your comfort.',
    phases: [
      { key: 'inhale', label: 'Inhale', hint: 'Breathe in gently', duration: 4 },
      { key: 'hold', label: 'Hold', hint: 'Pause softly', duration: 2 },
      { key: 'exhale', label: 'Exhale', hint: 'Release completely', duration: 6 },
      { key: 'holdEmpty', label: 'Rest', hint: 'Quiet pause', duration: 2 }
    ]
  }
];

export function formatPhaseSeconds(sec) {
  const rounded = Math.round(sec * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatPatternRatio(patternId, phases) {
  if (patternId === 'sigh' && phases.length === 3) {
    return `${formatPhaseSeconds(phases[0].duration)} + ${formatPhaseSeconds(phases[1].duration)} · ${formatPhaseSeconds(phases[2].duration)}`;
  }
  return phases.map((p) => formatPhaseSeconds(p.duration)).join(' · ');
}

export class BreathingController {
  constructor({ audio, visuals, onSessionComplete, patterns = BREATHING_PATTERNS }) {
    this.audio = audio;
    this.visuals = visuals;
    this.onSessionComplete = onSessionComplete;

    this.patterns = patterns;
    this.patternId = patterns[0].id;
    this.includeOptionalPhases = true;
    this.multiplier = 1;
    this.customDurations = { inhale: 4, hold: 2, exhale: 6, holdEmpty: 2 };
    this.durationMinutes = 3; // 0 = endless
    this.hapticsEnabled = true;

    this.running = false;
    this.completed = false;
    this.rafId = null;
    this.bgTimerId = null;
    this.lastFrameTs = 0;

    this.phaseIndex = 0;
    this.phaseElapsed = 0;
    this.totalElapsed = 0;
    this.cyclesCompleted = 0;
    this.listeners = new Set();

    if (this.audio && typeof this.audio.onChange === 'function') {
      this.audio.onChange((st) => {
        if (!this.running || this.activeDefinition.selfPaced) return;
        if (st.chimeMode !== 'off') {
          this.audio.acquireBackgroundAudio('breathing');
        } else {
          this.audio.releaseBackgroundAudio('breathing');
        }
      });
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.running) return;
        this.syncTimersForVisibility();
      });
    }
  }

  onUpdate(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get activeDefinition() {
    return this.patterns.find((p) => p.id === this.patternId) || this.patterns[0];
  }

  getScaledPattern(patternId = this.patternId) {
    const base = patternId === this.patternId
      ? this.activeDefinition
      : this.patterns.find((p) => p.id === patternId) || this.patterns[0];
    let rawPhases = base.phases;
    if (base.id === 'custom') {
      const customPhases = [
        { key: 'inhale', label: 'Inhale', hint: 'Breathe in gently', duration: this.customDurations.inhale },
        { key: 'hold', label: 'Hold', hint: 'Pause softly', duration: this.customDurations.hold },
        { key: 'exhale', label: 'Exhale', hint: 'Release completely', duration: this.customDurations.exhale },
        { key: 'holdEmpty', label: 'Rest', hint: 'Quiet pause', duration: this.customDurations.holdEmpty }
      ].filter((p) => p.duration > 0);
      rawPhases = customPhases.length ? customPhases : base.phases;
    }

    const activePhases = this.includeOptionalPhases ? rawPhases : rawPhases.filter((p) => !p.optional);
    const scaledPhases = base.selfPaced ? activePhases : activePhases.map((p) => ({
      ...p,
      duration: Math.max(0.5, Math.round(p.duration * this.multiplier * 100) / 100)
    }));

    return {
      ...base,
      ratio: formatPatternRatio(base.id, scaledPhases),
      phases: scaledPhases
    };
  }

  getActivePattern() {
    return this.getScaledPattern(this.patternId);
  }

  setMultiplier(val) {
    const next = Math.max(0.5, Math.min(2.5, Math.round(Number(val) * 100) / 100));
    if (!Number.isFinite(next) || next === this.multiplier) return;

    const prevPattern = this.getActivePattern();
    const prevPhase = prevPattern.phases[this.phaseIndex];
    const progress = prevPhase ? Math.min(1, this.phaseElapsed / Math.max(0.1, prevPhase.duration)) : 0;

    this.multiplier = next;

    const nextPattern = this.getActivePattern();
    const nextPhase = nextPattern.phases[this.phaseIndex];
    if (nextPhase && this.totalElapsed > 0) {
      this.phaseElapsed = progress * nextPhase.duration;
    }
    this.emitState();
  }

  stepMultiplier(delta) {
    const next = Math.round((this.multiplier + delta) * 4) / 4;
    this.setMultiplier(next);
  }

  setPattern(id, { includeOptionalPhases = true } = {}) {
    if (!this.patterns.some((p) => p.id === id)) return;
    this.reset(false);
    this.patternId = id;
    this.includeOptionalPhases = includeOptionalPhases;
    this.emitState();
  }

  setCustomDuration(key, seconds) {
    const clamped = Math.max(key === 'inhale' || key === 'exhale' ? 1 : 0, Math.min(12, Number(seconds)));
    this.customDurations[key] = clamped;
    if (this.patternId === 'custom') {
      this.reset(false);
    }
    this.emitState();
  }

  setDurationMinutes(mins) {
    this.durationMinutes = Number(mins);
    this.emitState();
  }

  setHaptics(enabled) {
    this.hapticsEnabled = Boolean(enabled);
    this.emitState();
  }

  start() {
    if (this.running) return;
    if (this.completed) this.reset(false);
    this.running = true;
    if (this.activeDefinition.selfPaced) {
      this.emitState();
      return;
    }
    this.lastFrameTs = performance.now();
    this.audio.ensureContext();
    if (this.audio.chimeMode !== 'off' && typeof this.audio.acquireBackgroundAudio === 'function') {
      this.audio.acquireBackgroundAudio('breathing');
    }
    const pattern = this.getActivePattern();
    const phase = pattern.phases[this.phaseIndex] || pattern.phases[0];
    this.triggerPhaseFeedback(phase);
    this.syncTimersForVisibility();
    this.emitState();
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    if (this.activeDefinition.selfPaced) {
      this.emitState();
      return;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.bgTimerId) {
      clearInterval(this.bgTimerId);
      this.bgTimerId = null;
    }
    this.audio.stopBreathCue();
    if (typeof this.audio.releaseBackgroundAudio === 'function') {
      this.audio.releaseBackgroundAudio('breathing');
    }
    this.visuals.setBreathEnergy(0.25);
    this.emitState();
  }

  toggle() {
    if (!this.running) this.start();
    else if (this.activeDefinition.selfPaced) this.stepSelfPaced(1);
    else this.pause();
  }

  stepSelfPaced(direction) {
    const pattern = this.activeDefinition;
    if (!this.running || !pattern.selfPaced) return;
    const last = pattern.phases.length - 1;
    const next = this.phaseIndex + direction;
    if (next > last) {
      this.completed = true;
      this.cyclesCompleted = 1;
      this.phaseElapsed = pattern.phases[last].duration;
      this.running = false;
    } else {
      this.phaseIndex = Math.max(0, next);
    }
    this.emitState();
  }

  reset(emit = true) {
    this.pause();
    this.audio.stopBreathCue();
    this.completed = false;
    this.phaseIndex = 0;
    this.phaseElapsed = 0;
    this.totalElapsed = 0;
    this.cyclesCompleted = 0;
    this.visuals.setBreathEnergy(0.25);
    if (emit) this.emitState();
  }

  triggerPhaseFeedback(phase, isCycleEnd = false) {
    if (!phase) return;
    this.audio.playBreathCue(phase.key, phase.duration, isCycleEnd);
    if (this.hapticsEnabled && navigator.vibrate) {
      if (isCycleEnd) navigator.vibrate([22, 50, 28]);
      else if (phase.key === 'inhale') navigator.vibrate(25);
      else if (phase.key === 'inhale2') navigator.vibrate([18, 40, 18]);
      else if (phase.key === 'exhale') navigator.vibrate(35);
      else navigator.vibrate(14);
    }
  }

  syncTimersForVisibility() {
    if (this.activeDefinition.selfPaced) return;
    const isHidden = typeof document !== 'undefined' && document.hidden;
    if (isHidden) {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (!this.bgTimerId) {
        this.bgTimerId = setInterval(() => this.advance(performance.now(), true), 250);
      }
    } else {
      if (this.bgTimerId) {
        clearInterval(this.bgTimerId);
        this.bgTimerId = null;
      }
      this.advance(performance.now(), false);
      if (this.running && !this.rafId) {
        this.loop();
      }
    }
  }

  advance(now, isBackground = false) {
    if (!this.running || this.activeDefinition.selfPaced) return;
    const rawDt = Math.max(0, (now - this.lastFrameTs) / 1000);
    const dt = isBackground ? Math.min(2.0, rawDt) : Math.min(0.1, rawDt);
    this.lastFrameTs = now;

    const pattern = this.getActivePattern();
    const phases = pattern.phases;

    this.phaseElapsed += dt;
    this.totalElapsed += dt;

    while (this.phaseElapsed >= phases[this.phaseIndex].duration) {
      const duration = phases[this.phaseIndex].duration;
      if (pattern.singleRound && this.phaseIndex === phases.length - 1) {
        this.totalElapsed -= this.phaseElapsed - duration;
        this.phaseElapsed = duration;
        this.cyclesCompleted += 1;
        this.completed = true;
        break;
      }
      this.phaseElapsed -= duration;
      this.phaseIndex = (this.phaseIndex + 1) % phases.length;
      const completedCycle = this.phaseIndex === 0;
      if (completedCycle) {
        this.cyclesCompleted += 1;
      }
      this.triggerPhaseFeedback(phases[this.phaseIndex], completedCycle);
    }

    // Check timed session completion
    if (this.completed || (this.durationMinutes > 0 && this.totalElapsed >= this.durationMinutes * 60)) {
      this.pause();
      this.audio.playBell('complete');
      if (this.onSessionComplete) {
        this.onSessionComplete({
          type: 'breathing',
          patternName: pattern.name,
          minutes: this.completed ? this.totalElapsed / 60 : this.durationMinutes,
          cycles: this.cyclesCompleted
        });
      }
      if (!this.completed) this.reset(true);
      return;
    }

    if (!isBackground) {
      this.emitState();
    }
  }

  loop() {
    const step = (now) => {
      if (!this.running || (typeof document !== 'undefined' && document.hidden)) {
        this.rafId = null;
        return;
      }
      this.advance(now, false);
      if (this.running) {
        this.rafId = requestAnimationFrame(step);
      }
    };
    this.rafId = requestAnimationFrame(step);
  }

  computeOrbScale(phase, progress) {
    // Smooth ease-in-out sine curve
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);
    if (!this.running && this.totalElapsed === 0) return 0.62;
    switch (phase.key) {
      case 'inhale':
        return 0.56 + ease * (this.patternId === 'sigh' ? 0.34 : 0.44);
      case 'inhale2':
        return 0.90 + ease * 0.12;
      case 'hold':
        return 1.0 + Math.sin(progress * Math.PI * 2) * 0.015;
      case 'exhale':
        return 1.0 - ease * 0.44;
      case 'holdEmpty':
        return 0.56 - Math.sin(progress * Math.PI) * 0.015;
      default:
        return 0.7;
    }
  }

  emitState() {
    const pattern = this.getActivePattern();
    const phase = pattern.phases[this.phaseIndex] || pattern.phases[0];
    const progress = Math.min(1, this.phaseElapsed / Math.max(0.1, phase.duration));
    const remainingPhase = Math.max(0, phase.duration - this.phaseElapsed);
    const orbScale = this.computeOrbScale(phase, progress);

    // Sync canvas breath aura
    const normalizedEnergy = Math.max(0, Math.min(1, (orbScale - 0.52) / 0.5));
    this.visuals.setBreathEnergy(this.running ? normalizedEnergy : 0.25);

    const totalTarget = this.durationMinutes > 0 ? this.durationMinutes * 60 : null;
    const remainingSession = totalTarget !== null ? Math.max(0, totalTarget - this.totalElapsed) : null;

    const payload = {
      running: this.running,
      completed: this.completed,
      pattern,
      phase,
      phaseIndex: this.phaseIndex,
      progress,
      remainingPhase,
      orbScale,
      cyclesCompleted: this.cyclesCompleted,
      totalElapsed: this.totalElapsed,
      remainingSession,
      durationMinutes: this.durationMinutes,
      multiplier: this.multiplier,
      hapticsEnabled: this.hapticsEnabled,
      customDurations: { ...this.customDurations }
    };

    this.listeners.forEach((fn) => fn(payload));
  }
}
