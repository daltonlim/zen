/**
 * Zen (/zen)
 * Minimalist Zen breathing experience combining serene Zen color palettes,
 * WebGL fluid topographic ribbons, Plus Jakarta Sans typography,
 * organic Zen halo progress with smooth dissolving fades, selectable music,
 * nature layers, and customizable phase / cycle-end chimes.
 */

import { MeditationAudioEngine, MUSIC_TRACKS, CHIME_STYLES } from '../js/audio-engine.js';
import { BreathingController } from '../js/breathing.js?v=20261225g';
import { EXERCISE_PATTERNS } from './exercise-patterns.js?v=20261225d';
import { REEL_GROUPS, resolveReelExerciseId } from './reel-exercises.js?v=20261225j';
import { createMistSoftener, linkMistProgram, mistBufferSize } from './mist-softening.mjs';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

const SVG_NS = 'http://www.w3.org/2000/svg';
const HALO_CX = 180;
const HALO_CY = 180;
const HALO_R = 162;

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/* ---------- Serene Zen Palettes & WebGL Topo Shader ---------- */

const ZEN_PALETTES = [
  {
    name: 'jade',
    label: 'Jade Mist',
    bg: '#0a1514',
    a: '#174542',
    b: '#2f6e62',
    c: '#5fa090',
    d: '#b5ddd2',
    ink: '#9ee6d4',
    mode: [0, 1, 0, 0, 0.22],
    density: 1.32,
    flow: 0.34
  },
  {
    name: 'lotus',
    label: 'Indigo Lotus',
    bg: '#0c1020',
    a: '#23305e',
    b: '#474f85',
    c: '#777db5',
    d: '#c6cbf0',
    ink: '#b8c1ff',
    mode: [0, 0, 1, 0, 0.2],
    density: 1.3,
    flow: 0.32
  },
  {
    name: 'sand',
    label: 'Warm Sand',
    bg: '#16120f',
    a: '#54382a',
    b: '#805c43',
    c: '#b08b67',
    d: '#e2cfb8',
    ink: '#e8cba8',
    mode: [1, 0, 0, 0, 0.22],
    density: 1.28,
    flow: 0.30
  },
  {
    name: 'sea',
    label: 'Deep Sea',
    bg: '#07121b',
    a: '#143854',
    b: '#26627c',
    c: '#5594ab',
    d: '#bcdde8',
    ink: '#9ad7ec',
    mode: [0, 1, 0, 0, 0.24],
    density: 1.34,
    flow: 0.33
  }
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const VERT = `
attribute vec2 aPos;
uniform float uAsp;
varying mediump vec2 vUv;
varying mediump vec2 vP;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vP = vec2((vUv.x - 0.5) * uAsp, vUv.y - 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying mediump vec2 vUv;
varying mediump vec2 vP;
uniform float uT;
uniform float uLevel;
uniform float uBass;
uniform float uDensity;
uniform vec2 uRc;
uniform vec2 uRs;
uniform vec3 uBg;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uD;
uniform vec4 uW;
uniform float uCenter;

float hash(vec2 p) {
#ifdef GL_FRAGMENT_PRECISION_HIGH
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
#else
  return fract(sin(dot(mod(p, 32.0), vec2(3.41, 5.79))) * 97.41);
#endif
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.45;
  }
  return v / 0.84;
}

vec3 ramp(float t) {
  vec3 c = uBg;
  c = mix(c, uA, smoothstep(0.00, 0.22, t));
  c = mix(c, uB, smoothstep(0.20, 0.42, t));
  c = mix(c, uC, smoothstep(0.38, 0.58, t));
  c = mix(c, uD, smoothstep(0.54, 0.68, t));
  c = mix(c, uB, smoothstep(0.68, 0.84, t));
  c = mix(c, uBg, smoothstep(0.80, 1.00, t));
  return c;
}

void main() {
  float t = uT;
  vec2 p = vP;

  vec2 q = vec2(fbm(p * 1.25 + vec2(0.0, t * 0.07)), fbm(p * 1.25 + vec2(5.2, -t * 0.06)));
  vec2 w = p + (q - 0.5) * (0.42 + uLevel * 0.36);
  float n = fbm(w * 1.45 + t * 0.035);

  float h = uCenter * (1.0 - length(w) * 2.1 + (n - 0.5) * 0.25);

  if (uW.x > 0.01) {
    float hE = smoothstep(0.26, 0.72, abs(w.y) + (n - 0.5) * 0.3) * 1.05 + (n - 0.5) * 0.12;
    h += uW.x * hE;
  }

  if (uW.y > 0.01) {
    float d1 = length((w - uRc) * uRs);
    float d2 = length((w + uRc) * uRs);
    float hR = max(1.0 - d1 * 1.3, 1.0 - d2 * 1.3) + (n - 0.5) * 0.14 - uBass * 0.05;
    h += uW.y * hR;
  }

  if (uW.z > 0.01 || uW.w > 0.01) {
    vec2 c = vec2(0.2, 0.42);
    vec2 dv = w - c;
    float ang = length(dv) * 3.2 - t * 0.12;
    float co = cos(ang);
    float si = sin(ang);
    vec2 sw = c + mat2(co, si, -si, co) * dv;
    float mask = smoothstep(0.12, 0.6, length(w * vec2(0.5, 1.0)));
    float hS = (fbm(sw * 1.35 + 3.0) * 1.25 - 0.1 + abs(w.y) * 0.3) * mask;
    float hF = (n * 1.35 - 0.1) * (0.15 + 0.85 * mask);
    h += uW.z * hS + uW.w * hF;
  }

  h += (uLevel * 0.22 + uBass * 0.12) * smoothstep(0.0, 0.3, h);

  float band = fract(h * uDensity - t * 0.07);
  float amp = smoothstep(0.06, 0.42, h);
  vec3 col = mix(uBg, ramp(band), amp);

  col *= 1.0 - 0.34 * length((vUv - 0.5) * vec2(0.8, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`;

class TopoBackdrop {
  constructor(canvas, { batterySaver = false } = {}) {
    this.canvas = canvas;
    this.paletteIdx = 0;
    this.breathEnergy = 0.2;
    this.targetBreathEnergy = 0.2;
    this.target = this.toVec(ZEN_PALETTES[0]);
    this.cur = this.target.slice();
    this.batterySaver = false;
    this.glReady = false;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.stopBackdrop?.();
      this.detachBackdrop?.();
      delete canvas.dataset.ready;
      this.glReady = false;
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      if (!this.batterySaver) this.initGL();
    });
    this.setBatterySaver(batterySaver);
  }

  toVec(p) {
    return [
      ...hexToRgb(p.bg),
      ...hexToRgb(p.a),
      ...hexToRgb(p.b),
      ...hexToRgb(p.c),
      ...hexToRgb(p.d),
      ...p.mode,
      p.density,
      p.flow
    ];
  }

  setBatterySaver(enabled) {
    this.batterySaver = Boolean(enabled);
    document.body.dataset.batterySaver = this.batterySaver ? '1' : '0';
    if (this.batterySaver) {
      this.stopBackdrop?.();
      delete this.canvas.dataset.ready;
    } else {
      if (!this.glReady && !this.contextLost) this.initGL();
      else this.requestBackdrop?.();
    }
  }

  setPalette(idx) {
    this.paletteIdx = ((idx % ZEN_PALETTES.length) + ZEN_PALETTES.length) % ZEN_PALETTES.length;
    const p = ZEN_PALETTES[this.paletteIdx];
    this.target = this.toVec(p);
    this.paletteDirty = true;
    document.body.dataset.palette = p.name;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && document.body.dataset.eink !== '1') {
      themeMeta.setAttribute('content', p.bg);
    }
    try { localStorage.setItem('stillwater_zen_palette', String(this.paletteIdx)); } catch (_) {}
    this.requestBackdrop?.();
  }

  setBreathEnergy(val) {
    this.targetBreathEnergy = Math.max(0, Math.min(1, val));
  }

  initGL() {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false
    });
    if (!gl) return;

    const prog = linkMistProgram(gl, VERT, FRAG);
    if (!prog) return;
    const buf = gl.createBuffer();
    if (!buf) {
      gl.deleteProgram(prog);
      return;
    }
    let softener = createMistSoftener(gl);
    delete this.canvas.dataset.softened;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const u = (name) => gl.getUniformLocation(prog, name);
    const uni = {
      asp: u('uAsp'),
      t: u('uT'),
      level: u('uLevel'),
      bass: u('uBass'),
      density: u('uDensity'),
      rc: u('uRc'),
      rs: u('uRs'),
      bg: u('uBg'),
      a: u('uA'),
      b: u('uB'),
      c: u('uC'),
      d: u('uD'),
      w: u('uW'),
      center: u('uCenter')
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let needsResize = true;
    const syncSize = () => {
      const cw = Math.max(1, this.canvas.clientWidth);
      const ch = Math.max(1, this.canvas.clientHeight);
      let [bufW, bufH] = mistBufferSize(cw, ch);
      if (softener) {
        // Match the CSS fallback's screen-space blur, independent of DPR.
        const blur = Math.max(14, Math.min(window.innerWidth, window.innerHeight * 1.7778) * 0.0135);
        if (softener.resize(bufW, bufH, blur * bufW / cw, blur * bufH / ch)) {
          this.canvas.dataset.softened = '';
        } else {
          softener.dispose();
          softener = null;
          delete this.canvas.dataset.softened;
        }
      }
      if (!softener) {
        const scale = Math.min(0.6, 1100 / Math.max(cw, ch));
        bufW = Math.max(1, Math.round(cw * scale));
        bufH = Math.max(1, Math.round(ch * scale));
      }
      if (this.canvas.width !== bufW || this.canvas.height !== bufH) {
        this.canvas.width = bufW;
        this.canvas.height = bufH;
      }
      if (!softener) gl.viewport(0, 0, bufW, bufH);
      const asp = cw / ch;
      gl.uniform1f(uni.asp, asp);
      if (asp > 1.0) {
        gl.uniform2f(uni.rc, asp * 0.5 + 0.12, 0.0);
        gl.uniform2f(uni.rs, 1.15, 0.8);
      } else {
        gl.uniform2f(uni.rc, 0.0, 0.66);
        gl.uniform2f(uni.rs, 0.9, 1.15);
      }
    };
    const frameInterval = 1000 / 30;
    let lastDraw = null;
    let driftTime = this.driftTime ?? 0;
    let nextDraw = null;
    let frameId = null;
    let timerId = null;
    let lastEnergy = null;
    this.paletteDirty = true;
    const canDraw = () => !document.hidden && !this.batterySaver && !this.contextLost;

    const frame = (now) => {
      frameId = null;
      if (!canDraw()) return;
      gl.useProgram(prog);
      if (needsResize) {
        syncSize();
        needsResize = false;
      }

      const elapsed = lastDraw === null ? 0 : Math.max(0, Math.min(0.25, (now - lastDraw) / 1000));
      lastDraw = now;
      const still = reducedMotion.matches;
      const firstDraw = !this.canvas.hasAttribute('data-ready');
      if (this.paletteDirty) {
        const blend = still || firstDraw ? 1 : 1 - Math.exp(-elapsed / 0.47);
        this.paletteDirty = false;
        for (let i = 0; i < this.cur.length; i++) {
          const value = this.cur[i] + (this.target[i] - this.cur[i]) * blend;
          this.cur[i] = Math.abs(this.target[i] - value) < 0.0001 ? this.target[i] : value;
          if (this.cur[i] !== this.target[i]) this.paletteDirty = true;
        }
        gl.uniform3f(uni.bg, this.cur[0], this.cur[1], this.cur[2]);
        gl.uniform3f(uni.a, this.cur[3], this.cur[4], this.cur[5]);
        gl.uniform3f(uni.b, this.cur[6], this.cur[7], this.cur[8]);
        gl.uniform3f(uni.c, this.cur[9], this.cur[10], this.cur[11]);
        gl.uniform3f(uni.d, this.cur[12], this.cur[13], this.cur[14]);
        gl.uniform4f(uni.w, this.cur[15], this.cur[16], this.cur[17], this.cur[18]);
        gl.uniform1f(uni.center, this.cur[19]);
        gl.uniform1f(uni.density, this.cur[20]);
      }
      if (still) {
        this.breathEnergy = 0.25;
      } else {
        const delta = this.targetBreathEnergy - this.breathEnergy;
        this.breathEnergy = Math.abs(delta) < 0.0001
          ? this.targetBreathEnergy
          : this.breathEnergy + delta * (1 - Math.exp(-elapsed / 0.23));
        driftTime += elapsed * this.cur[21];
      }

      gl.uniform1f(uni.t, driftTime);
      if (lastEnergy !== this.breathEnergy) {
        lastEnergy = this.breathEnergy;
        gl.uniform1f(uni.level, lastEnergy * 0.65);
        gl.uniform1f(uni.bass, lastEnergy * 0.5);
      }

      softener?.beginScene();
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      softener?.finishScene();
      if (firstDraw) this.canvas.dataset.ready = '';
      if (!still) {
        // Arm one wakeup for the next presentation; don't poll at panel refresh rate.
        nextDraw = Math.max(now + frameInterval / 2, (nextDraw ?? now) + frameInterval);
        timerId = setTimeout(this.requestBackdrop, Math.max(0, nextDraw - performance.now() - 4));
      }
    };

    this.requestBackdrop = () => {
      if (timerId !== null) clearTimeout(timerId);
      timerId = null;
      if (canDraw() && frameId === null) {
        frameId = requestAnimationFrame(frame);
      }
    };
    this.stopBackdrop = () => {
      if (timerId !== null) clearTimeout(timerId);
      if (frameId !== null) cancelAnimationFrame(frameId);
      timerId = null;
      frameId = null;
      this.driftTime = driftTime;
      lastDraw = null;
      nextDraw = null;
    };

    const resizeBackdrop = () => {
      needsResize = true;
      this.requestBackdrop();
    };
    const motionChanged = () => {
      this.stopBackdrop();
      this.requestBackdrop();
    };
    const visibilityChanged = () => {
      if (document.hidden) this.stopBackdrop();
      else this.requestBackdrop();
    };
    window.addEventListener('resize', resizeBackdrop, { passive: true });
    reducedMotion.addEventListener?.('change', motionChanged);
    document.addEventListener('visibilitychange', visibilityChanged);
    this.detachBackdrop = () => {
      window.removeEventListener('resize', resizeBackdrop);
      reducedMotion.removeEventListener?.('change', motionChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };

    this.glReady = true;
    this.requestBackdrop();
  }
}

/* ---------- Zen Mode App Controller ---------- */

const ZEN_PATTERN_IDS = ['box', '478', 'sigh', 'calm46', 'coherent'];
const EXERCISE_GROUPS = [{ name: 'Zen essentials', patterns: EXERCISE_PATTERNS }, ...REEL_GROUPS];
const ALL_EXERCISES = EXERCISE_GROUPS.flatMap(({ patterns }) => patterns);
const REEL_IDS = new Set(REEL_GROUPS.flatMap(({ patterns }) => patterns.map(({ id }) => id)));

const SIMPLE_TRACKS = MUSIC_TRACKS.map((t) => ({
  id: t.id,
  name: t.id === 'silence' ? 'Nature Only' : t.name,
  mood: t.id === 'silence' ? 'No music' : t.mood
}));

const AMBIENT_MODES = {
  none:  { rain: 0,    ocean: 0,    forest: 0, hearth: 0, brown: 0 },
  rain:  { rain: 0.35, ocean: 0,    forest: 0, hearth: 0, brown: 0 },
  ocean: { rain: 0,    ocean: 0.45, forest: 0, hearth: 0, brown: 0 },
  brown: { rain: 0,    ocean: 0,    forest: 0, hearth: 0, brown: 0.35 }
};

class ZenStillwater {
  constructor() {
    this.params = new URLSearchParams(window.location.search);
    this.exerciseView = this.params.get('view') === 'exercises';
    this.patternIds = this.exerciseView ? ALL_EXERCISES.map(({ id }) => id) : ZEN_PATTERN_IDS;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.setupExerciseView();
    this.backdropMode = this.resolveInitialBackdropMode();
    this.lastColorBackdrop = this.backdropMode === 'eink'
      ? (window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 900 ? 'saver' : 'fluid')
      : this.backdropMode;

    this.topo = new TopoBackdrop($('#topo-canvas'), { batterySaver: this.backdropMode !== 'fluid' });
    this.audio = new MeditationAudioEngine();
    this.ambientMode = 'rain';
    this.applyAmbientLevels('rain', false);

    this.breathing = new BreathingController({
      audio: this.audio,
      visuals: this.topo,
      patterns: this.exerciseView ? ALL_EXERCISES : undefined,
      onSessionComplete: () => {}
    });
    this.breathing.setDurationMinutes(0);

    this.haloGeomKey = '';
    this.haloSegments = [];
    this.lastCyclesCompleted = 0;
    this.wasActive = false;
    this.lastEinkTickKey = '';
    this.dom = {
      hero: $('#breath-hero'),
      aura: $('#zen-aura'),
      core: $('#zen-core'),
      innerRing: $('.halo-inner-ring'),
      pearlAura: $('#halo-pearl').firstElementChild,
      pearlCore: $('#halo-pearl').lastElementChild,
      patternSummary: $('#pattern-summary'),
      cycleCount: $('#cycle-count'),
      phaseWord: $('#phase-word'),
      countdown: $('#countdown'),
      phaseHint: $('#phase-hint'),
      exerciseCue: $('#exercise-cue'),
      exerciseSelect: $('#exercise-select'),
      exerciseInstruction: $('#exercise-instruction'),
      exerciseCurrent: $('#exercise-current'),
      exerciseOutgoing: $('#exercise-outgoing'),
      lowerTeethOption: $('#lower-teeth-option'),
      includeLowerTeeth: $('#include-lower-teeth'),
      btnToggle: $('#btn-toggle'),
      btnReset: $('#btn-reset'),
      btnPrevStep: $('#btn-prev-step'),
      patternButtons: $$('#pattern-tabs [data-pattern]'),
      pacePicker: $('#pace-picker'),
      paceReadout: $('#pace-readout'),
      paceToggle: $('#pace-toggle'),
      paceSlider: $('#pace-slider'),
      btnPaceDown: $('#btn-pace-down'),
      btnPaceUp: $('#btn-pace-up')
    };
    this.lastUI = {};
    this.applyBackdropMode(this.backdropMode, false);
    this.init();
  }

  setupExerciseView() {
    const link = $('#view-link');
    const eink = this.params.get('eink') === '1' ? '&eink=1' : '';
    if (!this.exerciseView) {
      link.href = `?view=exercises${eink}`;
      return;
    }

    document.body.dataset.view = 'exercises';
    document.title = 'Relaxation Exercises · Zen';
    link.href = eink ? '?eink=1' : './';
    link.textContent = 'Back to Zen';
    $('#exercise-heading').classList.remove('hidden');
    $('#exercise-note').classList.remove('hidden');
    $('#exercise-cue').classList.remove('hidden');
    $('#exercise-guide').href = `./exercises/?read=1${eink}`;

    $('#pattern-tabs').classList.add('hidden');
    $('#exercise-picker').classList.remove('hidden');
    const select = $('#exercise-select');
    for (const { name, patterns } of EXERCISE_GROUPS) {
      const group = document.createElement('optgroup');
      group.label = name;
      group.append(...patterns.map(({ name, id }) => new Option(name, id)));
      select.append(group);
    }
    $('#breath-hero').setAttribute('aria-label', 'Start or pause exercise');
  }

  resolveInitialBackdropMode() {
    try {
      if (this.params.get('eink') === '1') return 'eink';
      const savedMode = localStorage.getItem('stillwater_zen_backdrop_mode');
      if (savedMode === 'fluid' || savedMode === 'saver' || savedMode === 'eink') {
        return savedMode;
      }
      const legacySaver = localStorage.getItem('stillwater_zen_battery_saver');
      if (legacySaver === '1') return 'saver';
      if (legacySaver === '0') return 'fluid';
    } catch (_) {}
    // Default to Battery Saver on phones/touch devices to keep them cool
    return window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 900 ? 'saver' : 'fluid';
  }

  applyBackdropMode(mode, persist = true) {
    if (!['fluid', 'saver', 'eink'].includes(mode)) return;
    this.backdropMode = mode;
    if (mode !== 'eink') this.lastColorBackdrop = mode;
    const isEink = mode === 'eink';
    document.body.dataset.eink = isEink ? '1' : '0';
    this.topo.setBatterySaver(mode !== 'fluid');

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isEink ? '#f8f7f3' : ZEN_PALETTES[this.topo.paletteIdx].bg);
    }

    if (persist) {
      try { localStorage.setItem('stillwater_zen_backdrop_mode', mode); } catch (_) {}
    }
    this.lastEinkTickKey = '';
    this.lastUI = {};
    this.renderBackdropChips();
    if (this.breathing && this.haloSegments.length) {
      this.breathing.emitState();
    }
  }

  init() {
    try {
      const savedPalette = Number(localStorage.getItem('stillwater_zen_palette'));
      if (Number.isInteger(savedPalette) && savedPalette >= 0) {
        this.topo.setPalette(savedPalette);
      }
      const savedPattern = localStorage.getItem('stillwater_breath_pattern');
      if (!this.exerciseView && this.patternIds.includes(savedPattern)) {
        this.breathing.setPattern(savedPattern);
      }
      const savedMult = Number(localStorage.getItem('stillwater_breath_multiplier'));
      if (Number.isFinite(savedMult) && savedMult >= 0.5 && savedMult <= 2.5) {
        this.breathing.setMultiplier(savedMult);
      }
      const savedTrack = localStorage.getItem('stillwater_simple_track');
      if (savedTrack && SIMPLE_TRACKS.some((t) => t.id === savedTrack)) {
        this.audio.setTrack(savedTrack, false);
      }
      const savedAmb = localStorage.getItem('stillwater_simple_ambient');
      if (savedAmb && AMBIENT_MODES[savedAmb]) {
        this.applyAmbientLevels(savedAmb, false);
      }
      const savedChimeMode = localStorage.getItem('stillwater_chime_mode');
      if (savedChimeMode) {
        this.audio.setChimeMode(savedChimeMode);
      }
      const savedChimeStyle = localStorage.getItem('stillwater_chime_style');
      if (savedChimeStyle) {
        this.audio.setChimeStyle(savedChimeStyle);
      }
    } catch (_) {}

    const requestedPattern = this.params.get('pattern');
    const linkedPattern = this.exerciseView ? resolveReelExerciseId(requestedPattern) : requestedPattern;
    if (this.patternIds.includes(linkedPattern)) {
      this.selectPattern(linkedPattern);
    }

    this.renderSoundMenuList();
    this.renderChimeStyleChips();
    this.renderBackdropChips();
    this.bindUI();
    this.audio.onChange((st) => this.renderAudio(st));
    this.breathing.onUpdate((st) => this.renderBreathing(st));

    this.renderAudio(this.audio.getState());
    this.breathing.emitState();
  }

  applyAmbientLevels(mode, autoPlay = true) {
    const levels = AMBIENT_MODES[mode] || AMBIENT_MODES.none;
    this.ambientMode = mode;
    Object.entries(levels).forEach(([k, v]) => {
      this.audio.setLayerLevel(k, v, false);
    });
    if (autoPlay && !this.audio.isPlaying && mode !== 'none') {
      this.audio.play();
    }
    try { localStorage.setItem('stillwater_simple_ambient', mode); } catch (_) {}
    this.renderAmbientChips();
  }

  renderSoundMenuList() {
    $('#sound-menu-list').innerHTML = SIMPLE_TRACKS.map((t) => `
      <button class="sound-option" data-track="${t.id}" role="menuitem">
        <span class="sound-option-text">
          <strong>${t.name}</strong>
          <small>${t.mood}</small>
        </span>
        <span class="sound-option-dot" aria-hidden="true"></span>
      </button>
    `).join('');
  }

  renderChimeStyleChips() {
    $('#chime-style-chips').innerHTML = CHIME_STYLES.map((c) => `
      <button data-chime-style="${c.id}" title="${c.description}">${c.shortName}</button>
    `).join('');
  }

  renderAmbientChips() {
    $$('#ambient-chips [data-ambient]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.ambient === this.ambientMode);
    });
  }

  renderBackdropChips() {
    $$('#backdrop-mode-chips [data-backdrop]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.backdrop === this.backdropMode);
    });
  }

  setSoundMenuOpen(open) {
    $('#sound-menu').classList.toggle('hidden', !open);
    $('#btn-sound-menu').setAttribute('aria-expanded', String(open));
  }

  selectPattern(id) {
    this.breathing.setPattern(id, { includeOptionalPhases: this.dom.includeLowerTeeth.checked });
  }

  bindUI() {
    const toggle = () => this.breathing.toggle();
    $('#btn-toggle').addEventListener('click', toggle);
    $('#breath-hero').addEventListener('click', toggle);
    $('#btn-reset').addEventListener('click', () => this.breathing.reset());
    this.dom.btnPrevStep.addEventListener('click', () => this.breathing.stepSelfPaced(-1));
    this.dom.exerciseSelect.addEventListener('change', (e) => this.selectPattern(e.target.value));
    this.dom.includeLowerTeeth.addEventListener('change', () => this.selectPattern('teeth-tracing'));

    // Pattern pills
    $('#pattern-tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pattern]');
      if (!btn) return;
      this.selectPattern(btn.dataset.pattern);
      if (!this.exerciseView) {
        try { localStorage.setItem('stillwater_breath_pattern', btn.dataset.pattern); } catch (_) {}
      }
    });

    // Pace multiplier stepper
    const persistMult = () => {
      try { localStorage.setItem('stillwater_breath_multiplier', String(this.breathing.multiplier)); } catch (_) {}
    };
    $('#btn-pace-down').addEventListener('click', () => {
      this.breathing.stepMultiplier(-0.25);
      persistMult();
    });
    $('#btn-pace-up').addEventListener('click', () => {
      this.breathing.stepMultiplier(0.25);
      persistMult();
    });

    const pacePicker = $('#pace-picker');
    const pacePill = $('#pace-pill');
    const paceSliderPanel = $('#pace-slider-panel');
    const paceHover = window.matchMedia('(min-width: 721px) and (hover: hover) and (pointer: fine)');
    const { paceToggle, paceSlider } = this.dom;
    let pacePinned = false;
    const setPaceOpen = (open) => {
      if (!open) pacePinned = false;
      pacePill.classList.toggle('is-open', open);
      paceSliderPanel.hidden = !open;
      paceToggle.setAttribute('aria-expanded', String(open));
    };
    paceToggle.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && paceHover.matches) setPaceOpen(true);
    });
    pacePicker.addEventListener('pointerleave', () => {
      if (!pacePinned && document.activeElement !== paceSlider) setPaceOpen(false);
    });
    pacePicker.addEventListener('focusout', (e) => {
      if (!pacePicker.contains(e.relatedTarget)) setPaceOpen(false);
    });
    paceToggle.addEventListener('click', () => {
      pacePinned = !pacePinned;
      setPaceOpen(pacePinned);
    });
    paceSlider.addEventListener('input', () => {
      this.breathing.setMultiplier(paceSlider.valueAsNumber);
      persistMult();
    });

    // Sound play/pause & picker popover
    $('#btn-sound').addEventListener('click', () => this.audio.togglePlay());
    $('#btn-sound-menu').addEventListener('click', (e) => {
      e.stopPropagation();
      const isClosed = $('#sound-menu').classList.contains('hidden');
      this.setSoundMenuOpen(isClosed);
    });

    $('#sound-menu-list').addEventListener('click', (e) => {
      const opt = e.target.closest('[data-track]');
      if (!opt) return;
      const trackId = opt.dataset.track;
      if (trackId === 'silence' && this.ambientMode === 'none') {
        this.applyAmbientLevels('rain', false);
      }
      this.audio.setTrack(trackId, true);
      try { localStorage.setItem('stillwater_simple_track', trackId); } catch (_) {}
      this.setSoundMenuOpen(false);
    });

    $('#ambient-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ambient]');
      if (!btn) return;
      this.applyAmbientLevels(btn.dataset.ambient, true);
    });

    // Phase & Cycle-End Chime timing + sound selection
    $('#chime-mode-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chime-mode]');
      if (!btn) return;
      const mode = btn.dataset.chimeMode;
      this.audio.setChimeMode(mode);
      try { localStorage.setItem('stillwater_chime_mode', mode); } catch (_) {}
      if (mode !== 'off') this.audio.previewChime(this.audio.chimeStyle);
    });

    $('#chime-style-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chime-style]');
      if (!btn) return;
      const style = btn.dataset.chimeStyle;
      this.audio.setChimeStyle(style);
      if (this.audio.chimeMode === 'off') {
        this.audio.setChimeMode('phase');
        try { localStorage.setItem('stillwater_chime_mode', 'phase'); } catch (_) {}
      }
      try { localStorage.setItem('stillwater_chime_style', style); } catch (_) {}
      this.audio.previewChime(style);
    });

    // Backdrop mode toggle (Fluid Mist WebGL vs Battery Saver CSS vs E-Ink)
    $('#backdrop-mode-chips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-backdrop]');
      if (!btn) return;
      this.applyBackdropMode(btn.dataset.backdrop, true);
    });

    document.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('#sound-picker-wrap')) {
        this.setSoundMenuOpen(false);
      }
      if (!pacePicker.contains(e.target)) setPaceOpen(false);
    });

    // Zen palette switcher (exits E-Ink if active, otherwise cycles jade -> lotus -> sand -> sea)
    $('#btn-palette').addEventListener('click', () => {
      if (this.backdropMode === 'eink') {
        this.applyBackdropMode(this.lastColorBackdrop, true);
      } else {
        this.topo.setPalette(this.topo.paletteIdx + 1);
      }
    });

    // Fullscreen toggle
    const fsBtn = $('#btn-fullscreen');
    const canFullscreen = Boolean(
      document.fullscreenEnabled ||
      document.webkitFullscreenEnabled ||
      document.documentElement.requestFullscreen ||
      document.documentElement.webkitRequestFullscreen
    );
    const getFullscreenEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const syncFullscreenUI = () => {
      const active = Boolean(getFullscreenEl());
      fsBtn.setAttribute('aria-pressed', String(active));
      fsBtn.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
      fsBtn.setAttribute('title', active ? 'Exit Fullscreen (F)' : 'Fullscreen (F)');
      fsBtn.querySelector('.icon-fs-enter').classList.toggle('hidden', active);
      fsBtn.querySelector('.icon-fs-exit').classList.toggle('hidden', !active);
    };
    const toggleFullscreen = async () => {
      if (!canFullscreen) return;
      try {
        if (getFullscreenEl()) {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } else {
          const el = document.documentElement;
          if (el.requestFullscreen) await el.requestFullscreen();
          else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        }
      } catch (_) {}
      syncFullscreenUI();
    };

    if (!canFullscreen) {
      fsBtn.classList.add('hidden');
    } else {
      fsBtn.addEventListener('click', toggleFullscreen);
      document.addEventListener('fullscreenchange', syncFullscreenUI);
      document.addEventListener('webkitfullscreenchange', syncFullscreenUI);
      syncFullscreenUI();
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.setSoundMenuOpen(false);
        if (document.activeElement === paceSlider) paceToggle.focus();
        setPaceOpen(false);
        return;
      }
      if (e.target === paceSlider || e.target === this.dom.exerciseSelect) return;
      if (e.code === 'Space') {
        if (paceToggle.contains(e.target)) return;
        if (this.exerciseView && e.target.closest('button, a, input')) return;
        e.preventDefault();
        toggle();
      } else if (e.key === 'm' || e.key === 'M') {
        this.audio.togglePlay();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'ArrowRight' && !this.breathing.activeDefinition.selfPaced) {
        this.breathing.stepMultiplier(0.25);
        persistMult();
      } else if (e.key === 'ArrowLeft' && !this.breathing.activeDefinition.selfPaced) {
        this.breathing.stepMultiplier(-0.25);
        persistMult();
      }
    });
  }

  renderAudio(state) {
    const track = SIMPLE_TRACKS.find((t) => t.id === state.currentTrackId) || SIMPLE_TRACKS[0];
    $('#sound-bars').classList.toggle('is-playing', state.isPlaying && !state.isMuted);
    $('#sound-label').textContent = state.isPlaying && !state.isMuted ? track.name : 'Sound Off';
    $$('#sound-menu-list [data-track]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.track === state.currentTrackId);
    });
    $$('#chime-mode-chips [data-chime-mode]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.chimeMode === state.chimeMode);
    });
    $$('#chime-style-chips [data-chime-style]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.chimeStyle === state.chimeStyle);
    });
    this.renderAmbientChips();
  }

  ensureHaloGeometry(phases) {
    const key = phases.map((p) => p.duration.toFixed(2)).join('|');
    if (this.haloGeomKey === key) return;
    this.haloGeomKey = key;

    const tracksGroup = $('#halo-tracks');
    const trailsGroup = $('#halo-trails');
    const fillsGroup = $('#halo-fills');
    const echoGroup = $('#halo-echo');
    tracksGroup.innerHTML = '';
    trailsGroup.innerHTML = '';
    fillsGroup.innerHTML = '';
    if (echoGroup) {
      echoGroup.innerHTML = '';
      echoGroup.classList.remove('is-fading');
    }

    const count = phases.length;
    const gapDeg = count <= 2 ? 9 : 7;
    const totalDur = phases.reduce((sum, p) => sum + Math.max(0.1, p.duration), 0);
    const availDeg = 360 - count * gapDeg;
    let cursor = -90 + gapDeg / 2;
    let elapsedFrac = 0;

    this.haloTotalDur = totalDur;
    this.haloSegments = phases.map((p) => {
      const dur = Math.max(0.1, p.duration);
      const frac = dur / totalDur;
      const startFrac = elapsedFrac;
      const endFrac = startFrac + frac;
      elapsedFrac = endFrac;

      const span = availDeg * frac;
      const startDeg = cursor;
      const endDeg = cursor + span;
      cursor = endDeg + gapDeg;

      const d = describeArc(HALO_CX, HALO_CY, HALO_R, startDeg, endDeg);

      const track = document.createElementNS(SVG_NS, 'path');
      track.setAttribute('class', 'halo-track');
      track.setAttribute('d', d);
      tracksGroup.appendChild(track);

      const trail = document.createElementNS(SVG_NS, 'path');
      trail.setAttribute('class', 'halo-trail');
      trail.setAttribute('d', d);
      trail.style.opacity = '0';
      trailsGroup.appendChild(trail);

      const fillGlow = document.createElementNS(SVG_NS, 'path');
      fillGlow.setAttribute('class', 'halo-fill-glow');
      fillGlow.setAttribute('d', d);
      fillGlow.setAttribute('pathLength', '100');
      fillGlow.setAttribute('stroke-dasharray', '100');
      fillGlow.setAttribute('stroke-dashoffset', '100');
      fillGlow.style.opacity = '0';
      fillsGroup.appendChild(fillGlow);

      const fill = document.createElementNS(SVG_NS, 'path');
      fill.setAttribute('class', 'halo-fill');
      fill.setAttribute('d', d);
      fill.setAttribute('pathLength', '100');
      fill.setAttribute('stroke-dasharray', '100');
      fill.setAttribute('stroke-dashoffset', '100');
      fill.style.opacity = '0';
      fillsGroup.appendChild(fill);

      return { d, dur, startFrac, endFrac, startDeg, endDeg, span, trail, fillGlow, fill };
    });
  }

  triggerHaloResetFade() {
    const echoGroup = $('#halo-echo');
    if (!echoGroup || !this.haloSegments.length) return;

    echoGroup.classList.remove('is-fading');
    echoGroup.innerHTML = '';

    let added = 0;
    this.haloSegments.forEach((seg) => {
      const trailOp = parseFloat(seg.trail.style.opacity || '0');
      if (trailOp > 0.02) {
        const arc = document.createElementNS(SVG_NS, 'path');
        arc.setAttribute('class', 'halo-echo-arc');
        arc.setAttribute('d', seg.d);
        arc.style.opacity = trailOp.toFixed(3);
        echoGroup.appendChild(arc);
        added++;
      }

      const fillOp = parseFloat(seg.fill.style.opacity || '0');
      const dashOffset = parseFloat(seg.fill.getAttribute('stroke-dashoffset') || '100');
      if (fillOp > 0.02 && dashOffset < 99.5) {
        const arc = document.createElementNS(SVG_NS, 'path');
        arc.setAttribute('class', 'halo-echo-arc');
        arc.setAttribute('d', seg.d);
        arc.setAttribute('pathLength', '100');
        arc.setAttribute('stroke-dasharray', '100');
        arc.setAttribute('stroke-dashoffset', dashOffset.toFixed(2));
        arc.style.opacity = fillOp.toFixed(3);
        echoGroup.appendChild(arc);
        added++;
      }
    });

    if (added > 0) {
      void echoGroup.getBoundingClientRect();
      echoGroup.classList.add('is-fading');
    }
  }

  renderBreathing(state) {
    const { running, completed, pattern, phase, phaseIndex, progress, remainingPhase, orbScale, cyclesCompleted, totalElapsed, multiplier } = state;

    this.ensureHaloGeometry(pattern.phases);

    const isEink = this.backdropMode === 'eink';
    const isIdle = !running && !completed && totalElapsed === 0;
    const resetFromActive = this.wasActive && isIdle;

    if (resetFromActive && !isEink) {
      this.triggerHaloResetFade();
    }

    this.lastCyclesCompleted = isIdle ? 0 : cyclesCompleted;
    this.wasActive = !isIdle;

    // In E-Ink mode, quantize visual updates to crisp 0.5s ticks to prevent ghosting & partial-refresh flicker
    const countdownVal = isIdle ? Math.ceil(pattern.phases[0].duration) : Math.max(1, Math.ceil(remainingPhase));
    let drawProgress = Math.max(0, Math.min(1, progress));
    if (isEink) {
      if (isIdle) {
        drawProgress = 0;
      } else {
        const dur = Math.max(0.1, phase.duration);
        const stepSec = 0.5;
        drawProgress = Math.min(1, (Math.floor((drawProgress * dur) / stepSec) * stepSec) / dur);
      }
      const tickKey = `${isIdle}|${running}|${completed}|${pattern.id}|${pattern.phases.length}|${phaseIndex}|${cyclesCompleted}|${countdownVal}|${Math.round(drawProgress * 100)}|${multiplier}`;
      if (tickKey === this.lastEinkTickKey) return;
      this.lastEinkTickKey = tickKey;
    }

    const d = this.dom;
    const prev = this.lastUI;

    if (prev.isIdle !== isIdle) {
      d.hero.classList.toggle('is-idle', isIdle);
      prev.isIdle = isIdle;
    }

    // Continuous normalized position within the current breath cycle [0..1)
    const activeSeg = this.haloSegments[isIdle ? 0 : Math.min(phaseIndex, this.haloSegments.length - 1)];
    const cycleU = (!isIdle && activeSeg)
      ? activeSeg.startFrac + (activeSeg.endFrac - activeSeg.startFrac) * drawProgress
      : 0;

    // Update phase arcs (solid crisp ink steps in E-Ink mode; smooth cross-cycle trail in color modes)
    this.haloSegments.forEach((seg, i) => {
      if (isIdle) {
        seg.trail.style.opacity = '0';
        seg.fillGlow.setAttribute('stroke-dashoffset', '100');
        seg.fillGlow.style.opacity = '0';
        seg.fill.setAttribute('stroke-dashoffset', '100');
        seg.fill.style.opacity = '0';
        return;
      }

      if (isEink) {
        seg.fillGlow.style.opacity = '0';
        seg.trail.style.strokeWidth = '';
        if (i < phaseIndex) {
          seg.trail.style.opacity = '1';
          seg.fill.setAttribute('stroke-dashoffset', '100');
          seg.fill.style.opacity = '0';
        } else if (i === phaseIndex) {
          const pct = Math.max(0, Math.min(100, drawProgress * 100));
          seg.trail.style.opacity = '0';
          seg.fill.setAttribute('stroke-dashoffset', (100 - pct).toFixed(2));
          seg.fill.style.opacity = pct > 0.5 ? '1' : '0';
        } else {
          seg.trail.style.opacity = '0';
          seg.fill.setAttribute('stroke-dashoffset', '100');
          seg.fill.style.opacity = '0';
        }
        return;
      }

      // 1) Continuous gently-fading afterglow for every segment completed at least once
      //    Never resets on cycle wrap — each arc fades smoothly over a full cycle behind the pearl
      const hasCompletedOnce = cyclesCompleted > 0 || i < phaseIndex;
      if (hasCompletedOnce) {
        let delta = cycleU - seg.endFrac;
        if (delta < 0) delta += 1;
        const t = Math.max(0, Math.min(1, delta));
        const trailOpacity = Math.pow(1 - t, 1.35);
        const trailWidth = 1.45 + 1.15 * Math.pow(1 - t, 1.15);
        seg.trail.style.opacity = trailOpacity.toFixed(3);
        seg.trail.style.strokeWidth = trailWidth.toFixed(2);
      } else {
        seg.trail.style.opacity = '0';
      }

      // 2) Active sweeping arc paints fresh full-brightness light behind the pearl
      if (i === phaseIndex) {
        const pct = Math.max(0, Math.min(100, drawProgress * 100));
        const dash = (100 - pct).toFixed(2);
        const entryFade = Math.min(1, pct / 3);
        seg.fillGlow.setAttribute('stroke-dashoffset', dash);
        seg.fillGlow.style.opacity = pct > 0.1 ? (entryFade * 0.2).toFixed(3) : '0';
        seg.fill.setAttribute('stroke-dashoffset', dash);
        seg.fill.style.opacity = pct > 0.1 ? entryFade.toFixed(3) : '0';
      } else {
        seg.fillGlow.setAttribute('stroke-dashoffset', '100');
        seg.fillGlow.style.opacity = '0';
        seg.fill.setAttribute('stroke-dashoffset', '100');
        seg.fill.style.opacity = '0';
      }
    });

    // Position the orbiting pearl along the active phase arc
    if (activeSeg) {
      const angle = isIdle ? activeSeg.startDeg : activeSeg.startDeg + activeSeg.span * drawProgress;
      const pt = polarToCartesian(HALO_CX, HALO_CY, HALO_R, angle);
      const px = pt.x.toFixed(2);
      const py = pt.y.toFixed(2);
      if (!isEink) {
        d.pearlAura.setAttribute('cx', px);
        d.pearlAura.setAttribute('cy', py);
      }
      d.pearlCore.setAttribute('cx', px);
      d.pearlCore.setAttribute('cy', py);
    }

    // Breath-synchronized scaling (disabled in E-Ink mode to keep typography sharp & ghost-free)
    if (isEink) {
      if (prev.einkTransformsCleared !== true) {
        d.aura.style.transform = '';
        d.core.style.transform = '';
        if (d.innerRing) d.innerRing.style.transform = '';
        prev.einkTransformsCleared = true;
      }
    } else {
      prev.einkTransformsCleared = false;
      const normBreath = (orbScale - 0.56) / 0.44;
      const auraScale = running ? 0.84 + normBreath * 0.36 : 0.96;
      const coreScale = running ? 0.96 + normBreath * 0.08 : 1;
      const innerRingScale = running ? 0.92 + normBreath * 0.14 : 1;

      d.aura.style.transform = `scale(${auraScale.toFixed(4)})`;
      d.aura.style.opacity = running ? (0.55 + normBreath * 0.45).toFixed(2) : '0.6';
      d.core.style.transform = `scale(${coreScale.toFixed(4)})`;
      if (d.innerRing) d.innerRing.style.transform = `scale(${innerRingScale.toFixed(4)})`;
    }

    // Dirty-checked text & control updates (avoids 60-120fps DOM layout thrashing)
    const summaryText = pattern.showSteps ? pattern.name : `${pattern.name} · ${pattern.ratio}`;
    if (prev.summary !== summaryText) {
      d.patternSummary.textContent = summaryText;
      prev.summary = summaryText;
    }

    let cycleText = '';
    if (completed) {
      cycleText = pattern.selfPaced ? 'Exercise complete' : 'Round complete';
    } else if (pattern.showSteps && !isIdle) {
      cycleText = `Step ${phaseIndex + 1} of ${pattern.phases.length}`;
    } else if (pattern.selfPaced) {
      cycleText = `Self-paced · ${pattern.phases.length} steps`;
    } else if (pattern.singleRound) {
      const seconds = Math.round(this.haloTotalDur);
      cycleText = `1 round · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    } else if (cyclesCompleted > 0) {
      cycleText = `${cyclesCompleted} ${cyclesCompleted === 1 ? 'cycle' : 'cycles'}`;
    }
    if (prev.cycleText !== cycleText) {
      d.cycleCount.textContent = cycleText;
      prev.cycleText = cycleText;
    }

    const phaseWord = completed ? 'Complete' : (isIdle ? (this.exerciseView ? 'Ready' : 'Breathe') : phase.label);
    const countdownText = completed ? '—' : String(pattern.selfPaced ? phaseIndex + 1 : countdownVal);
    const reelExercise = this.exerciseView && REEL_IDS.has(pattern.id);
    const phaseHint = completed
      ? (reelExercise ? 'Take a moment before moving on.' : 'Let your jaw stay soft and notice how you feel.')
      : (isIdle ? (pattern.ready || 'Tap to begin') : phase.hint);
    const toggleText = completed ? 'Repeat' : isIdle ? 'Begin' : pattern.selfPaced
      ? (phaseIndex === pattern.phases.length - 1 ? 'Finish' : 'Next step')
      : (running ? 'Pause' : 'Resume');

    if (reelExercise && (prev.phaseHint !== phaseHint || prev.patternId !== pattern.id)) {
      this.renderExerciseInstruction(phaseHint, pattern.selfPaced && running && !isEink && !this.reducedMotion.matches);
    }
    if (prev.reelExercise !== reelExercise) {
      d.exerciseInstruction.classList.toggle('hidden', !reelExercise);
      d.phaseHint.classList.toggle('hidden', reelExercise);
      prev.reelExercise = reelExercise;
    }
    const showPrevious = Boolean(pattern.selfPaced && running);
    if (prev.showPrevious !== showPrevious) {
      d.btnPrevStep.classList.toggle('hidden', !showPrevious);
      prev.showPrevious = showPrevious;
    }
    const previousDisabled = phaseIndex === 0;
    if (prev.previousDisabled !== previousDisabled) {
      d.btnPrevStep.disabled = previousDisabled;
      prev.previousDisabled = previousDisabled;
    }

    const showLowerTeeth = pattern.id === 'teeth-tracing';
    if (prev.showLowerTeeth !== showLowerTeeth) {
      d.lowerTeethOption.classList.toggle('hidden', !showLowerTeeth);
      prev.showLowerTeeth = showLowerTeeth;
    }
    const lowerTeethLocked = !isIdle && !completed;
    if (prev.lowerTeethLocked !== lowerTeethLocked) {
      d.includeLowerTeeth.disabled = lowerTeethLocked;
      prev.lowerTeethLocked = lowerTeethLocked;
    }

    if (this.exerciseView && (prev.phaseWord !== phaseWord || prev.phaseHint !== phaseHint)) {
      d.exerciseCue.textContent = `${phaseWord}. ${phaseHint}`;
    }

    const fadeWindow = Math.min(0.35, phase.duration / 4);
    const opacity = running && !pattern.selfPaced && !isEink && !this.reducedMotion.matches
      ? Math.min(1, (phase.duration - remainingPhase) / fadeWindow, remainingPhase / fadeWindow)
      : 1;
    const cueOpacity = Math.max(0, opacity).toFixed(2);
    if (prev.cueOpacity !== cueOpacity) {
      d.hero.style.setProperty('--cue-opacity', cueOpacity);
      if (reelExercise) d.exerciseCurrent.style.opacity = cueOpacity;
      prev.cueOpacity = cueOpacity;
    }
    if (reelExercise && prev.patternId !== pattern.id) d.exerciseCurrent.style.opacity = cueOpacity;

    if (prev.phaseWord !== phaseWord) { d.phaseWord.textContent = phaseWord; prev.phaseWord = phaseWord; }
    if (prev.countdown !== countdownText) { d.countdown.textContent = countdownText; prev.countdown = countdownText; }
    if (prev.phaseHint !== phaseHint) { d.phaseHint.textContent = phaseHint; prev.phaseHint = phaseHint; }
    if (prev.toggleText !== toggleText) { d.btnToggle.textContent = toggleText; prev.toggleText = toggleText; }
    if (prev.resetHidden !== isIdle) {
      d.btnReset.classList.toggle('hidden', isIdle);
      prev.resetHidden = isIdle;
    }

    if (prev.patternId !== pattern.id) {
      if (this.exerciseView) {
        d.exerciseSelect.value = pattern.id;
        d.pacePicker.classList.toggle('hidden', Boolean(pattern.selfPaced));
        d.hero.setAttribute('aria-label', pattern.selfPaced ? 'Advance exercise' : 'Start or pause exercise');
      }
      d.patternButtons.forEach((btn) => {
        const selected = btn.dataset.pattern === pattern.id;
        btn.classList.toggle('on', selected);
        btn.setAttribute('aria-pressed', String(selected));
      });
      prev.patternId = pattern.id;
    }

    if (prev.multiplier !== multiplier) {
      d.paceReadout.textContent = `${multiplier}×`;
      d.paceToggle.setAttribute('aria-label', `Adjust breathing pace: ${multiplier}×`);
      d.paceSlider.value = multiplier;
      d.paceSlider.setAttribute('aria-valuetext', `${multiplier}×`);
      const { min, max } = d.paceSlider;
      const fill = (multiplier - Number(min)) / (Number(max) - Number(min)) * 100;
      d.paceSlider.style.setProperty('--pace-fill', `${fill}%`);
      d.btnPaceDown.disabled = multiplier <= 0.5;
      d.btnPaceUp.disabled = multiplier >= 2.5;
      prev.multiplier = multiplier;
    }
  }

  renderExerciseInstruction(hint, fade) {
    const { exerciseCurrent, exerciseOutgoing } = this.dom;
    for (const layer of [exerciseCurrent, exerciseOutgoing]) {
      layer.getAnimations().forEach((animation) => animation.cancel());
    }
    if (fade && exerciseCurrent.textContent) {
      exerciseOutgoing.textContent = exerciseCurrent.textContent;
      exerciseOutgoing.animate([{ opacity: 1 }, { opacity: 0 }], 180);
      exerciseCurrent.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 120, fill: 'backwards' });
    } else {
      exerciseOutgoing.textContent = '';
    }
    exerciseCurrent.textContent = hint;
  }
}

const boot = () => {
  window.stillwaterZen = new ZenStillwater();
};
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
