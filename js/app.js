/**
 * Stillwater Main Application Controller
 * Wires together AmbientVisualEngine, MeditationAudioEngine, BreathingController,
 * MeditationController, and the Calm Down Toolkit.
 */

import {
  MeditationAudioEngine,
  MUSIC_TRACKS,
  AMBIENT_LAYERS,
  SOUND_PRESETS
} from './audio-engine.js';
import { AmbientVisualEngine, VISUAL_SCENES } from './visuals.js';
import { BreathingController, BREATHING_PATTERNS } from './breathing.js';
import { MeditationController, MEDITATION_JOURNEYS } from './meditation.js';
import {
  GROUNDING_STEPS,
  AFFIRMATIONS,
  MOOD_OPTIONS,
  PMRController,
  loadMindfulnessStats,
  recordMindfulSession,
  saveLastMood
} from './calm-tools.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

class StillwaterApp {
  constructor() {
    this.activeView = 'breathe';
    this.toastTimer = null;
    this.selectedMood = null;
    this.groundingStepIdx = 0;
    this.groundingChecked = new Set();
    this.affirmationIdx = 0;

    // Engines
    this.visuals = new AmbientVisualEngine($('#ambient-canvas'));
    this.audio = new MeditationAudioEngine();

    this.breathing = new BreathingController({
      audio: this.audio,
      visuals: this.visuals,
      onSessionComplete: (info) => this.handleSessionComplete(info)
    });

    this.meditation = new MeditationController({
      audio: this.audio,
      onSessionComplete: (info) => this.handleSessionComplete(info)
    });

    this.pmr = new PMRController({
      audio: this.audio,
      onUpdate: (state) => this.renderPMR(state)
    });

    this.init();
  }

  init() {
    this.restorePreferences();
    this.visuals.start();

    this.renderMoodChips();
    this.renderBreathingPatterns();
    this.renderMeditationJourneys();
    this.renderSoundPresets();
    this.renderMusicTracks();
    this.renderLayerSliders();
    this.renderSceneOptions();
    this.renderGrounding();
    this.renderAffirmation();
    this.renderStats();

    this.bindNavigation();
    this.bindHeaderActions();
    this.bindBreathingUI();
    this.bindMeditationUI();
    this.bindAudioUI();
    this.bindCalmToolsUI();
    this.bindCanvasInteractions();
    this.bindKeyboardShortcuts();

    // Subscribe to reactive engine updates
    this.audio.onChange((state) => this.syncAudioUI(state));
    this.breathing.onUpdate((state) => this.syncBreathingUI(state));
    this.meditation.onUpdate((state) => this.syncMeditationUI(state));

    // Initial state sync
    this.syncAudioUI(this.audio.getState());
    this.breathing.emitState();
    this.meditation.emit();
    this.pmr.emit();
  }

  restorePreferences() {
    try {
      const savedScene = localStorage.getItem('stillwater_scene');
      if (savedScene && VISUAL_SCENES.some((s) => s.id === savedScene)) {
        this.applyScene(savedScene, false);
      }
      if (localStorage.getItem('stillwater_mood_hidden') === '1') {
        $('#mood-strip').classList.add('hidden');
      }
      const savedMult = Number(localStorage.getItem('stillwater_breath_multiplier'));
      if (Number.isFinite(savedMult) && savedMult >= 0.5 && savedMult <= 2.5) {
        this.breathing.setMultiplier(savedMult);
      }
      const savedChimeMode = localStorage.getItem('stillwater_chime_mode');
      if (savedChimeMode) {
        this.audio.setChimeMode(savedChimeMode);
        const modeEl = $('#select-chime-mode');
        if (modeEl) modeEl.value = this.audio.chimeMode;
      }
      const savedChimeStyle = localStorage.getItem('stillwater_chime_style');
      if (savedChimeStyle) {
        this.audio.setChimeStyle(savedChimeStyle);
        const styleEl = $('#select-chime-style');
        if (styleEl) styleEl.value = this.audio.chimeStyle;
      }
    } catch (_) {}
  }

  showToast(message, durationMs = 3600) {
    const el = $('#calm-toast');
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, durationMs);
  }

  handleSessionComplete(info) {
    recordMindfulSession(info.minutes || 1);
    this.renderStats();
    const label = info.type === 'breathing'
      ? `${info.patternName} complete · ${info.cycles} calm cycles added`
      : `${info.journeyName} complete · ${info.minutes} mindful minutes recorded`;
    this.showToast(`✨ ${label}`, 5200);
  }

  // ==================== NAVIGATION & HEADER ====================

  switchView(viewId) {
    this.activeView = viewId;
    $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${viewId}`));
    $$('.nav-pill, .bottom-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  bindNavigation() {
    $$('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => this.switchView(btn.dataset.view));
    });
    $('#brand-home').addEventListener('click', () => this.switchView('breathe'));
    $('#mini-info').addEventListener('click', () => this.switchView('sounds'));
  }

  bindHeaderActions() {
    // SOS Calm instant grounding shortcut
    $('#btn-sos').addEventListener('click', () => {
      this.switchView('calm');
      this.selectCalmTool('grounding');
      this.groundingStepIdx = 0;
      this.groundingChecked.clear();
      this.renderGrounding();
      if (!this.audio.isPlaying) {
        this.audio.applyPreset('rainy-sanctuary');
      }
      this.showToast('You are safe. Take one slow breath and follow the 5-4-3-2-1 guide.');
    });

    // Visual Scene switcher modal
    $('#btn-scenes').addEventListener('click', () => {
      $('#scene-modal').classList.remove('hidden');
    });
    $('#btn-close-scenes').addEventListener('click', () => {
      $('#scene-modal').classList.add('hidden');
    });
    $('#scene-modal').addEventListener('click', (e) => {
      if (e.target.id === 'scene-modal') $('#scene-modal').classList.add('hidden');
    });

    const openZenMode = () => {
      try {
        localStorage.setItem('stillwater_breath_pattern', this.breathing.patternId);
        localStorage.setItem('stillwater_breath_multiplier', String(this.breathing.multiplier));
        localStorage.setItem('stillwater_simple_track', this.audio.currentTrackId);
        localStorage.setItem('stillwater_chime_mode', this.audio.chimeMode);
        localStorage.setItem('stillwater_chime_style', this.audio.chimeStyle);
      } catch (_) {}
      window.location.href = '../';
    };
    this.openZenMode = openZenMode;
    $('#btn-focus').addEventListener('click', openZenMode);
    $('#btn-med-focus').addEventListener('click', openZenMode);
    $('#btn-exit-focus').addEventListener('click', () => document.body.classList.remove('focus-mode'));
  }

  applyScene(sceneId, persist = true) {
    this.visuals.setScene(sceneId);
    document.body.dataset.scene = sceneId;
    $$('.scene-option').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.scene === sceneId);
    });
    if (persist) {
      try { localStorage.setItem('stillwater_scene', sceneId); } catch (_) {}
    }
  }

  renderSceneOptions() {
    const grid = $('#scene-grid');
    grid.innerHTML = VISUAL_SCENES.map((s) => `
      <button class="scene-option ${s.id === this.visuals.sceneId ? 'active' : ''}" data-scene="${s.id}">
        <span class="scene-swatch" style="background: ${s.swatch}"></span>
        <div>
          <div class="scene-name">${s.name}</div>
          <div class="scene-sub">${s.subtitle}</div>
        </div>
      </button>
    `).join('');

    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('.scene-option');
      if (!btn) return;
      this.applyScene(btn.dataset.scene);
      $('#scene-modal').classList.add('hidden');
    });
  }

  // ==================== MOOD CHECK-IN ====================

  renderMoodChips() {
    const wrap = $('#mood-chips');
    wrap.innerHTML = MOOD_OPTIONS.map((m) => `
      <button class="mood-chip" data-mood="${m.id}">
        <span>${m.emoji}</span>
        <span>${m.label}</span>
      </button>
    `).join('');

    wrap.addEventListener('click', (e) => {
      const chip = e.target.closest('.mood-chip');
      if (!chip) return;
      const mood = MOOD_OPTIONS.find((m) => m.id === chip.dataset.mood);
      if (!mood) return;
      this.selectedMood = mood;
      saveLastMood(mood.id);
      $$('.mood-chip').forEach((c) => c.classList.toggle('active', c === chip));
      $('#mood-advice-text').textContent = mood.advice;
      $('#btn-apply-mood').textContent = mood.actionLabel;
      $('#mood-recommendation').classList.remove('hidden');
    });

    $('#btn-apply-mood').addEventListener('click', () => {
      if (!this.selectedMood) return;
      const p = this.selectedMood.preset;
      if (p.scene) this.applyScene(p.scene);
      if (p.soundPreset) this.audio.applyPreset(p.soundPreset);
      if (p.view === 'breathe') {
        this.switchView('breathe');
        if (p.pattern) this.breathing.setPattern(p.pattern);
        this.breathing.start();
      } else if (p.view === 'meditate') {
        this.switchView('meditate');
        if (p.journey) this.meditation.setJourney(p.journey);
        this.meditation.start();
      } else if (p.view === 'calm') {
        this.switchView('calm');
        if (p.tool) this.selectCalmTool(p.tool);
      }
      this.showToast(`Sanctuary tuned for ${this.selectedMood.label.toLowerCase()} relief`);
    });

    $('#btn-hide-mood').addEventListener('click', () => {
      $('#mood-strip').classList.add('hidden');
      try { localStorage.setItem('stillwater_mood_hidden', '1'); } catch (_) {}
    });
  }

  // ==================== BREATHING VIEW ====================

  renderBreathingPatterns() {
    const grid = $('#pattern-grid');
    grid.innerHTML = BREATHING_PATTERNS.map((p) => `
      <button class="select-card ${p.id === this.breathing.patternId ? 'active' : ''}" data-pattern="${p.id}">
        <div class="card-top">
          <span class="card-title">${p.name}</span>
          <span class="card-ratio">${p.ratio}</span>
        </div>
        <div class="card-tag">${p.tag}</div>
        <p class="card-desc">${p.description}</p>
      </button>
    `).join('');

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-pattern]');
      if (!card) return;
      this.breathing.setPattern(card.dataset.pattern);
      $('#custom-rhythm-card').classList.toggle('hidden', card.dataset.pattern !== 'custom');
    });
  }

  bindBreathingUI() {
    const toggle = () => this.breathing.toggle();
    $('#btn-breath-toggle').addEventListener('click', toggle);
    $('#orb-tap-area').addEventListener('click', toggle);
    $('#orb-tap-area').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
    $('#btn-breath-reset').addEventListener('click', () => this.breathing.reset());
    $('#btn-breath-music').addEventListener('click', () => {
      this.audio.togglePlay();
      if (this.audio.isPlaying) {
        this.showToast(`Playing ${MUSIC_TRACKS.find((t) => t.id === this.audio.currentTrackId)?.name || 'Ambient Music'}`);
      }
    });

    // Session duration chips
    $('#breath-duration-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mins]');
      if (!btn) return;
      this.breathing.setDurationMinutes(Number(btn.dataset.mins));
      $$('#breath-duration-pills .chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });

    // Breathing pace multiplier controls
    const persistMultiplier = (val) => {
      try { localStorage.setItem('stillwater_breath_multiplier', String(val)); } catch (_) {}
    };
    $('#breath-multiplier-controls').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mult]');
      if (!btn) return;
      const val = Number(btn.dataset.mult);
      this.breathing.setMultiplier(val);
      persistMultiplier(this.breathing.multiplier);
    });
    $('#btn-pace-down').addEventListener('click', () => {
      this.breathing.stepMultiplier(-0.25);
      persistMultiplier(this.breathing.multiplier);
    });
    $('#btn-pace-up').addEventListener('click', () => {
      this.breathing.stepMultiplier(0.25);
      persistMultiplier(this.breathing.multiplier);
    });

    // Chime timing, chime sound style & haptics
    $('#select-chime-mode').addEventListener('change', (e) => {
      const mode = e.target.value;
      this.audio.setChimeMode(mode);
      try { localStorage.setItem('stillwater_chime_mode', mode); } catch (_) {}
      if (mode !== 'off') this.audio.previewChime(this.audio.chimeStyle);
    });
    $('#select-chime-style').addEventListener('change', (e) => {
      const style = e.target.value;
      this.audio.setChimeStyle(style);
      try { localStorage.setItem('stillwater_chime_style', style); } catch (_) {}
      if (this.audio.chimeMode === 'off') {
        this.audio.setChimeMode('phase');
        $('#select-chime-mode').value = 'phase';
        try { localStorage.setItem('stillwater_chime_mode', 'phase'); } catch (_) {}
      }
      this.audio.previewChime(style);
    });
    $('#chk-haptics').addEventListener('change', (e) => {
      this.breathing.setHaptics(e.target.checked);
    });

    // Custom rhythm sliders
    ['inhale', 'hold', 'exhale', 'holdEmpty'].forEach((key) => {
      const input = $(`#custom-${key}`);
      input.addEventListener('input', () => {
        const val = Number(input.value);
        $(`#val-custom-${key}`).textContent = `${val}s`;
        this.breathing.setCustomDuration(key, val);
      });
    });
  }

  syncBreathingUI(state) {
    const { running, pattern, phase, progress, remainingPhase, orbScale, cyclesCompleted, remainingSession, totalElapsed, multiplier } = state;

    $('#breath-pattern-badge').textContent = `${pattern.name} · ${pattern.ratio}`;
    const timeLabel = remainingSession !== null ? formatClock(remainingSession) : formatClock(totalElapsed);
    $('#breath-session-meta').textContent = `${timeLabel} · ${cyclesCompleted} ${cyclesCompleted === 1 ? 'cycle' : 'cycles'}`;

    // Sync pace multiplier readout, preset pills, and live scaled pattern card ratios
    $('#breath-multiplier-readout').textContent = `${multiplier}×`;
    $$('#breath-multiplier-controls [data-mult]').forEach((btn) => {
      btn.classList.toggle('active', Math.abs(Number(btn.dataset.mult) - multiplier) < 0.001);
    });
    $('#btn-pace-down').disabled = multiplier <= 0.5;
    $('#btn-pace-up').disabled = multiplier >= 2.5;

    // Update orb scaling & halo glow
    $('#breathing-orb').style.transform = `scale(${orbScale.toFixed(4)})`;
    $('#orb-halo').style.transform = `scale(${(0.68 + orbScale * 0.42).toFixed(4)})`;
    $('#orb-halo').style.opacity = (0.35 + orbScale * 0.55).toFixed(3);

    // SVG circular progress ring (circumference = 2 * PI * 118 ≈ 741.4)
    const circ = 741.4;
    const offset = running || totalElapsed > 0 ? circ * (1 - progress) : circ;
    $('#breath-ring-progress').style.strokeDashoffset = offset.toFixed(2);

    // Labels
    if (!running && totalElapsed === 0) {
      $('#breath-phase-label').textContent = 'Ready';
      $('#breath-countdown').textContent = Math.ceil(pattern.phases[0].duration);
      $('#breath-tap-hint').textContent = 'Tap to begin';
      $('#breath-phase-hint').textContent = pattern.description;
      $('#breath-toggle-label').textContent = 'Begin Breathing';
    } else {
      $('#breath-phase-label').textContent = phase.label;
      $('#breath-countdown').textContent = Math.max(1, Math.ceil(remainingPhase));
      $('#breath-tap-hint').textContent = running ? 'Tap to pause' : 'Paused';
      $('#breath-phase-hint').textContent = phase.hint;
      $('#breath-toggle-label').textContent = running ? 'Pause' : 'Resume';
    }

    // Highlight active pattern card & show live multiplied ratio on every card
    $$('#pattern-grid [data-pattern]').forEach((card) => {
      const id = card.dataset.pattern;
      card.classList.toggle('active', id === pattern.id);
      const ratioEl = card.querySelector('.card-ratio');
      if (ratioEl) {
        ratioEl.textContent = this.breathing.getScaledPattern(id).ratio;
      }
    });
  }

  // ==================== MEDITATION VIEW ====================

  renderMeditationJourneys() {
    const grid = $('#journey-grid');
    grid.innerHTML = MEDITATION_JOURNEYS.map((j) => `
      <button class="select-card ${j.id === this.meditation.journeyId ? 'active' : ''}" data-journey="${j.id}">
        <div class="card-top">
          <span class="card-title">${j.name}</span>
          <span class="card-ratio">${j.recommendedMin} min</span>
        </div>
        <p class="card-desc">${j.subtitle}</p>
      </button>
    `).join('');

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-journey]');
      if (!card) return;
      this.meditation.setJourney(card.dataset.journey);
      this.syncMeditationDurationPills();
    });
  }

  syncMeditationDurationPills() {
    $$('#med-duration-pills .chip-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mins) === this.meditation.durationMinutes);
    });
  }

  bindMeditationUI() {
    $('#btn-med-toggle').addEventListener('click', () => this.meditation.toggle());
    $('#btn-med-reset').addEventListener('click', () => this.meditation.reset());
    $('#btn-test-bowl').addEventListener('click', () => this.audio.playBell('single'));

    $('#med-duration-pills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mins]');
      if (!btn) return;
      this.meditation.setDuration(Number(btn.dataset.mins));
      this.syncMeditationDurationPills();
    });

    $('#med-interval-select').addEventListener('change', (e) => {
      this.meditation.setIntervalBell(Number(e.target.value));
    });

    $('#chk-voice-guide').addEventListener('change', (e) => {
      this.audio.setVoiceEnabled(e.target.checked);
      if (e.target.checked) {
        this.showToast('Spoken mindfulness cues enabled');
      }
    });
  }

  syncMeditationUI(state) {
    $('#med-journey-badge').textContent = state.journey.name;
    $('#med-time-display').textContent = formatClock(state.remaining);
    $('#med-status-label').textContent = state.running
      ? 'Sitting in stillness'
      : state.elapsed > 0 ? 'Paused' : 'Ready to sit';
    $('#med-toggle-label').textContent = state.running
      ? 'Pause'
      : state.elapsed > 0 ? 'Resume' : 'Begin Meditation';

    const promptEl = $('#med-prompt-text');
    if (promptEl.textContent !== state.promptText) {
      promptEl.style.opacity = '0.25';
      setTimeout(() => {
        promptEl.textContent = state.promptText;
        promptEl.style.opacity = '1';
      }, 180);
    }

    const circ = 666;
    $('#med-ring-progress').style.strokeDashoffset = (circ * (1 - state.progress)).toFixed(2);

    $$('#journey-grid [data-journey]').forEach((card) => {
      card.classList.toggle('active', card.dataset.journey === state.journey.id);
    });
  }

  // ==================== SOUNDS & MIXER VIEW ====================

  renderSoundPresets() {
    const wrap = $('#sound-presets');
    wrap.innerHTML = SOUND_PRESETS.map((p) => `
      <button class="preset-pill" data-preset="${p.id}">${p.name}</button>
    `).join('');

    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      this.audio.applyPreset(btn.dataset.preset);
      const p = SOUND_PRESETS.find((x) => x.id === btn.dataset.preset);
      this.showToast(`Loaded "${p.name}" soundscape`);
    });
  }

  renderMusicTracks() {
    const grid = $('#track-grid');
    grid.innerHTML = MUSIC_TRACKS.map((t) => `
      <button class="select-card track-card" data-track="${t.id}">
        <div class="track-left">
          <div class="track-dot" style="border-color: ${t.accent}55; color: ${t.accent}">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
          </div>
          <div class="track-meta">
            <div class="card-title">${t.name}</div>
            <div class="track-sub">${t.subtitle}</div>
            <div class="card-tag" style="margin-top:4px; margin-bottom:0; color:${t.accent}">${t.mood} · ${t.badge}</div>
          </div>
        </div>
        <div class="eq-bars" aria-hidden="true"><span></span><span></span><span></span></div>
      </button>
    `).join('');

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('[data-track]');
      if (!card) return;
      const trackId = card.dataset.track;
      if (this.audio.currentTrackId === trackId && this.audio.isPlaying) {
        this.audio.pause();
      } else {
        this.audio.setTrack(trackId, true);
      }
    });
  }

  renderLayerSliders() {
    const wrap = $('#layer-sliders');
    wrap.innerHTML = AMBIENT_LAYERS.map((l) => `
      <div class="slider-row">
        <label for="layer-${l.id}">
          <span>${l.name}</span>
          <strong id="val-layer-${l.id}">0%</strong>
        </label>
        <input type="range" id="layer-${l.id}" data-layer="${l.id}" min="0" max="1" step="0.01" value="${this.audio.layerLevels[l.id] || 0}" />
      </div>
    `).join('');

    wrap.addEventListener('input', (e) => {
      const input = e.target.closest('[data-layer]');
      if (!input) return;
      this.audio.setLayerLevel(input.dataset.layer, Number(input.value), true);
    });
  }

  bindAudioUI() {
    $('#btn-mini-play').addEventListener('click', () => this.audio.togglePlay());
    $('#btn-mini-mute').addEventListener('click', () => this.audio.toggleMute());
    $('#btn-play-bowl-sound').addEventListener('click', () => this.audio.playBell('single'));

    $('#slider-music-vol').addEventListener('input', (e) => {
      this.audio.setMusicVolume(Number(e.target.value));
    });
    $('#slider-master-vol').addEventListener('input', (e) => {
      this.audio.setMasterVolume(Number(e.target.value));
    });
  }

  syncAudioUI(state) {
    const track = MUSIC_TRACKS.find((t) => t.id === state.currentTrackId) || MUSIC_TRACKS[0];
    const mini = $('#mini-player');
    mini.classList.toggle('is-playing', state.isPlaying && !state.isMuted);

    $('#mini-track-name').textContent = track.name;
    const activeLayerNames = state.activeLayers
      .map((id) => AMBIENT_LAYERS.find((l) => l.id === id)?.name)
      .filter(Boolean);

    if (!state.isPlaying) {
      $('#mini-layers-label').textContent = 'Tap play for royalty-free calm music';
    } else if (activeLayerNames.length) {
      $('#mini-layers-label').textContent = `Layered with ${activeLayerNames.join(' · ')}`;
    } else {
      $('#mini-layers-label').textContent = `${track.mood} · Playing continuously`;
    }

    // Play/Pause icons
    $('#btn-mini-play .icon-play').classList.toggle('hidden', state.isPlaying);
    $('#btn-mini-play .icon-pause').classList.toggle('hidden', !state.isPlaying);

    // Mute icons
    $('#btn-mini-mute .icon-vol').classList.toggle('hidden', state.isMuted);
    $('#btn-mini-mute .icon-muted').classList.toggle('hidden', !state.isMuted);

    // Track cards active/playing states
    $$('#track-grid [data-track]').forEach((card) => {
      const isCurrent = card.dataset.track === state.currentTrackId;
      card.classList.toggle('active', isCurrent);
      card.classList.toggle('playing', isCurrent && state.isPlaying && !state.isMuted);
    });

    // Sync sliders
    $('#slider-music-vol').value = state.musicVolume;
    $('#val-music-vol').textContent = `${Math.round(state.musicVolume * 100)}%`;
    $('#slider-master-vol').value = state.masterVolume;
    $('#val-master-vol').textContent = `${Math.round(state.masterVolume * 100)}%`;

    AMBIENT_LAYERS.forEach((l) => {
      const val = state.layerLevels[l.id] || 0;
      const input = $(`#layer-${l.id}`);
      const readout = $(`#val-layer-${l.id}`);
      if (input) input.value = val;
      if (readout) readout.textContent = `${Math.round(val * 100)}%`;
    });
  }

  // ==================== CALM TOOLKIT ====================

  selectCalmTool(toolId) {
    $$('.tool-tab').forEach((t) => t.classList.toggle('active', t.dataset.tool === toolId));
    $$('.tool-panel').forEach((p) => p.classList.toggle('active', p.id === `tool-${toolId}`));
  }

  bindCalmToolsUI() {
    $$('.tool-tab').forEach((tab) => {
      tab.addEventListener('click', () => this.selectCalmTool(tab.dataset.tool));
    });

    // Grounding reset
    $('#btn-grounding-reset').addEventListener('click', () => {
      this.groundingStepIdx = 0;
      this.groundingChecked.clear();
      this.renderGrounding();
    });

    // Worry Release dissolving to stardust
    $('#btn-release-worry').addEventListener('click', () => {
      const input = $('#worry-input');
      const wrap = $('#worry-box-wrap');
      const feedback = $('#worry-feedback');
      if (!input.value.trim()) {
        input.focus();
        this.showToast('Write a thought or worry first, then let it float away');
        return;
      }

      const rect = wrap.getBoundingClientRect();
      this.audio.playBell('single');
      this.visuals.burstStardust(rect.left + rect.width / 2, rect.top + rect.height / 2);
      wrap.classList.add('dissolving');
      feedback.classList.remove('hidden');

      setTimeout(() => {
        input.value = '';
        wrap.classList.remove('dissolving');
      }, 1150);
    });

    // PMR controls
    $('#btn-pmr-toggle').addEventListener('click', () => {
      if (this.pmr.running) this.pmr.pause();
      else this.pmr.start();
    });
    $('#btn-pmr-reset').addEventListener('click', () => this.pmr.reset());

    // Affirmations controls
    $('#btn-aff-prev').addEventListener('click', () => {
      this.affirmationIdx = (this.affirmationIdx - 1 + AFFIRMATIONS.length) % AFFIRMATIONS.length;
      this.renderAffirmation();
    });
    $('#btn-aff-next').addEventListener('click', () => {
      this.affirmationIdx = (this.affirmationIdx + 1) % AFFIRMATIONS.length;
      this.renderAffirmation();
    });
  }

  renderGrounding() {
    const indicators = $('#grounding-step-indicators');
    indicators.innerHTML = GROUNDING_STEPS.map((_, i) => {
      const cls = i < this.groundingStepIdx ? 'done' : i === this.groundingStepIdx ? 'current' : '';
      return `<span class="g-step-pill ${cls}"></span>`;
    }).join('');

    const body = $('#grounding-body');
    if (this.groundingStepIdx >= GROUNDING_STEPS.length) {
      body.innerHTML = `
        <div class="grounding-number">✓</div>
        <h3>You are grounded here &amp; now</h3>
        <p class="grounding-prompt">Notice how your shoulders feel right now. You brought yourself back to the present moment.</p>
        <button class="btn-primary" id="btn-grounding-again">Practice Again</button>
      `;
      $('#btn-grounding-again').addEventListener('click', () => {
        this.groundingStepIdx = 0;
        this.groundingChecked.clear();
        this.renderGrounding();
      });
      return;
    }

    const step = GROUNDING_STEPS[this.groundingStepIdx];
    body.innerHTML = `
      <div class="grounding-number">${step.count}</div>
      <h3>${step.title}</h3>
      <p class="grounding-prompt">${step.prompt}</p>
      <div class="grounding-tap-dots" id="grounding-tap-dots">
        ${Array.from({ length: step.count }, (_, idx) => {
          const checked = this.groundingChecked.has(idx);
          return `<button class="sense-orb ${checked ? 'checked' : ''}" data-dot="${idx}" aria-label="Mark item ${idx + 1} noticed">${checked ? '✓' : idx + 1}</button>`;
        }).join('')}
      </div>
      <p class="muted small">Tap each glowing orb as you notice one item around you</p>
    `;

    $('#grounding-tap-dots').addEventListener('click', (e) => {
      const orb = e.target.closest('[data-dot]');
      if (!orb) return;
      const idx = Number(orb.dataset.dot);
      if (this.groundingChecked.has(idx)) {
        this.groundingChecked.delete(idx);
      } else {
        this.groundingChecked.add(idx);
        this.audio.playRippleChime();
      }

      if (this.groundingChecked.size >= step.count) {
        this.renderGrounding();
        setTimeout(() => {
          this.groundingStepIdx += 1;
          this.groundingChecked.clear();
          if (this.groundingStepIdx >= GROUNDING_STEPS.length) {
            this.audio.playBell('complete');
            recordMindfulSession(2);
            this.renderStats();
          }
          this.renderGrounding();
        }, 420);
      } else {
        this.renderGrounding();
      }
    });
  }

  renderPMR(state) {
    if (state.completed) {
      recordMindfulSession(2);
      this.renderStats();
      this.showToast('✨ Full-body muscle release complete. Notice the warmth & heaviness.');
    }
    $('#pmr-step-count').textContent = `${state.groupIdx + 1} of ${state.totalGroups || 7}`;
    $('#pmr-group-name').textContent = state.group.name;
    const pill = $('#pmr-phase-pill');
    const isRelease = state.phase === 'release';
    pill.textContent = isRelease
      ? `Release & Melt · ${state.secondsLeft}s`
      : `Tense Gently · ${state.secondsLeft}s`;
    pill.classList.toggle('release', isRelease);
    $('#pmr-instruction').textContent = isRelease ? state.group.release : state.group.tense;
    const pct = ((state.groupIdx + (isRelease ? 0.7 : 0.25)) / (state.totalGroups || 7)) * 100;
    $('#pmr-bar-fill').style.width = `${Math.min(100, pct).toFixed(1)}%`;
    $('#btn-pmr-toggle').textContent = state.running ? 'Pause Release' : 'Start Guided Release';
  }

  renderAffirmation() {
    const quote = $('#affirmation-quote');
    quote.style.opacity = '0';
    setTimeout(() => {
      quote.textContent = `“${AFFIRMATIONS[this.affirmationIdx]}”`;
      $('#affirmation-index').textContent = `${this.affirmationIdx + 1} / ${AFFIRMATIONS.length}`;
      quote.style.opacity = '1';
    }, 150);
  }

  renderStats() {
    const stats = loadMindfulnessStats();
    $('#stat-minutes').textContent = stats.totalMinutes;
    $('#stat-sessions').textContent = stats.sessions;
    $('#stat-streak').textContent = stats.streakDays;
  }

  // ==================== CANVAS INTERACTIVITY & SHORTCUTS ====================

  bindCanvasInteractions() {
    document.addEventListener('pointerdown', (e) => {
      // Spawn peaceful ripple whenever tapping empty background space
      if (e.target.closest('button, input, textarea, select, .glass-card, .bottom-nav, .top-bar')) return;
      this.visuals.spawnRipple(e.clientX, e.clientY, 1.0);
      if (this.visuals.sceneId === 'ripples') {
        this.audio.playRippleChime();
      }
    });
  }

  bindKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea, select')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.activeView === 'breathe') this.breathing.toggle();
        else if (this.activeView === 'meditate') this.meditation.toggle();
        else this.audio.togglePlay();
      } else if (e.key === 'm' || e.key === 'M') {
        this.audio.toggleMute();
      } else if (e.key === 'f' || e.key === 'F') {
        this.openZenMode();
      } else if (e.key === 'Escape') {
        document.body.classList.remove('focus-mode');
        $('#scene-modal').classList.add('hidden');
      }
    });
  }
}

const boot = () => {
  window.stillwater = new StillwaterApp();
};
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
