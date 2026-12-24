/**
 * Stillwater Audio Engine
 * 100% original, royalty-free generative meditation music, nature soundscapes,
 * Tibetan singing bowls, and breath cues powered by the Web Audio API.
 */

export const MUSIC_TRACKS = [
  {
    id: 'celestial',
    name: 'Celestial Drift',
    subtitle: 'Warm ambient pads & floating shimmer chords',
    mood: 'Deep Calm',
    accent: '#818cf8',
    badge: 'Royalty-Free Synth'
  },
  {
    id: 'bowls',
    name: 'Tibetan Singing Bowls',
    subtitle: 'Resonant harmonic bowls & temple overtones',
    mood: 'Mindfulness',
    accent: '#f59e0b',
    badge: 'Harmonic Synthesis'
  },
  {
    id: 'solfeggio',
    name: '432 Hz Deep Stillness',
    subtitle: 'Warm harmonic drone tuned to 432 Hz',
    mood: 'Grounding',
    accent: '#38bdf8',
    badge: '432 Hz Drone'
  },
  {
    id: 'moonlit',
    name: 'Moonlit Felt Piano',
    subtitle: 'Soft pentatonic keys floating through mist',
    mood: 'Evening Rest',
    accent: '#c084fc',
    badge: 'Generative Keys'
  },
  {
    id: 'theta',
    name: 'Theta Binaural Sanctuary',
    subtitle: '6 Hz theta pulse nestled in warm harmonics',
    mood: 'Sleep & Focus',
    accent: '#2dd4bf',
    badge: 'Best w/ Headphones'
  },
  {
    id: 'silence',
    name: 'Pure Quiet',
    subtitle: 'No music — nature layers & bells only',
    mood: 'Silent Sit',
    accent: '#94a3b8',
    badge: 'Minimal'
  }
];

export const AMBIENT_LAYERS = [
  { id: 'rain', name: 'Soft Rain', icon: 'rain', color: '#60a5fa' },
  { id: 'ocean', name: 'Ocean Waves', icon: 'wave', color: '#2dd4bf' },
  { id: 'forest', name: 'Night Forest', icon: 'pine', color: '#4ade80' },
  { id: 'hearth', name: 'Warm Hearth', icon: 'flame', color: '#fb923c' },
  { id: 'brown', name: 'Brown Noise', icon: 'cloud', color: '#a78bfa' }
];

export const CHIME_STYLES = [
  { id: 'soft', name: 'Soft Bell', shortName: 'Bell', description: 'Warm rising & falling harmonic tones' },
  { id: 'bowl', name: 'Singing Bowl', shortName: 'Bowl', description: 'Resonant Tibetan temple bowl' },
  { id: 'wood', name: 'Temple Wood', shortName: 'Wood', description: 'Crisp Zen wooden block tap' },
  { id: 'drop', name: 'Water Drop', shortName: 'Drop', description: 'Crystalline gentle droplet' },
  { id: 'breath', name: 'Breath & Hold', shortName: 'Breath', description: 'Airy inhale/exhale wave & soft hold hum' }
];

export const CHIME_MODES = [
  { id: 'phase', name: 'Each Phase' },
  { id: 'cycle', name: 'Cycle End' },
  { id: 'off', name: 'Off' }
];

export const SOUND_PRESETS = [
  {
    id: 'rainy-sanctuary',
    name: 'Rainy Sanctuary',
    track: 'moonlit',
    layers: { rain: 0.55, ocean: 0, forest: 0.15, hearth: 0.25, brown: 0 }
  },
  {
    id: 'temple-dawn',
    name: 'Temple Dawn',
    track: 'bowls',
    layers: { rain: 0, ocean: 0, forest: 0.4, hearth: 0, brown: 0 }
  },
  {
    id: 'deep-sleep',
    name: 'Deep Sleep',
    track: 'theta',
    layers: { rain: 0.35, ocean: 0.45, forest: 0, hearth: 0, brown: 0.25 }
  },
  {
    id: 'ocean-drift',
    name: 'Ocean Drift',
    track: 'celestial',
    layers: { rain: 0, ocean: 0.6, forest: 0, hearth: 0, brown: 0 }
  },
  {
    id: 'quiet-mind',
    name: 'Quiet Mind',
    track: 'solfeggio',
    layers: { rain: 0, ocean: 0, forest: 0, hearth: 0, brown: 0.4 }
  }
];

export class MeditationAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicBus = null;
    this.ambienceBus = null;
    this.bellBus = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.compressor = null;

    this.isPlaying = false;
    this.isMuted = false;
    this.masterVolume = 0.72;
    this.musicVolume = 0.68;
    this.currentTrackId = 'celestial';

    this.trackNodes = [];
    this.trackTimers = [];
    this.layerStates = {};
    this.layerLevels = {
      rain: 0.25,
      ocean: 0,
      forest: 0,
      hearth: 0,
      brown: 0
    };

    this.noiseBuffers = {};
    this.activeBreathCueNodes = [];
    this.listeners = new Set();
    this.voiceEnabled = false;
    this.breathCuesEnabled = true;
    this.chimeMode = 'phase'; // 'phase' | 'cycle' | 'off'
    this.chimeStyle = 'soft'; // 'soft' | 'bowl' | 'wood' | 'drop' | 'breath'

    // iOS / iPhone screen-off background playback state
    this.bgOwners = new Set();
    this.keepaliveAudio = null;
    this.keepaliveUrl = null;
    this.mediaSessionBound = false;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (this.bgOwners.size > 0) {
          this.recoverBackgroundAudio();
        }
      });
    }
  }

  /**
   * Tell iOS Safari 17+ to use AVAudioSessionCategoryPlayback so audio
   * continues with the screen locked and past the hardware mute switch.
   */
  setPlaybackAudioSession() {
    try {
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.audioSession) {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}
  }

  /**
   * Build a tiny in-memory 2-second 8 kHz 16-bit mono WAV containing -90 dBFS
   * near-silent PCM so iOS Safari maintains a real media playback session
   * when the screen locks (pure AudioContext alone is suspended by iOS).
   */
  createSilentWavUrl() {
    if (this.keepaliveUrl) return this.keepaliveUrl;
    const sampleRate = 8000;
    const seconds = 2;
    const numSamples = sampleRate * seconds;
    const dataSize = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    // Alternating +/-1 LSB (-90 dBFS): completely inaudible, non-zero so iOS keeps session active
    for (let i = 0; i < numSamples; i++) {
      view.setInt16(44 + i * 2, (i & 1) ? 1 : -1, true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    this.keepaliveUrl = URL.createObjectURL(blob);
    return this.keepaliveUrl;
  }

  ensureKeepaliveAudio() {
    if (typeof document === 'undefined') return null;
    if (!this.keepaliveAudio) {
      const audio = document.createElement('audio');
      audio.src = this.createSilentWavUrl();
      audio.loop = true;
      audio.preload = 'auto';
      audio.playsInline = true;
      audio.setAttribute('playsinline', '');
      audio.setAttribute('webkit-playsinline', '');
      audio.volume = 0.01;
      audio.addEventListener('pause', () => {
        // If user tapped Pause on the iOS Lock Screen while music was playing, sync state cleanly
        if (this.isPlaying && this.bgOwners.has('music') && !audio._intentionalPause) {
          this.pause();
        }
      });
      this.keepaliveAudio = audio;
    }
    return this.keepaliveAudio;
  }

  acquireBackgroundAudio(owner) {
    this.bgOwners.add(owner);
    this.setPlaybackAudioSession();
    const audio = this.ensureKeepaliveAudio();
    if (audio && audio.paused) {
      audio._intentionalPause = false;
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    this.bindMediaSession();
    this.updateMediaSession();
  }

  releaseBackgroundAudio(owner) {
    this.bgOwners.delete(owner);
    if (this.bgOwners.size === 0 && this.keepaliveAudio && !this.keepaliveAudio.paused) {
      this.keepaliveAudio._intentionalPause = true;
      try { this.keepaliveAudio.pause(); } catch (_) {}
    }
    this.updateMediaSession();
  }

  recoverBackgroundAudio() {
    this.setPlaybackAudioSession();
    if (this.ctx && this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    if (this.keepaliveAudio && this.keepaliveAudio.paused && this.bgOwners.size > 0) {
      this.keepaliveAudio._intentionalPause = false;
      const p = this.keepaliveAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  bindMediaSession() {
    if (this.mediaSessionBound || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    this.mediaSessionBound = true;
    try {
      navigator.mediaSession.setActionHandler('play', () => this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('stop', () => this.pause());
    } catch (_) {}
  }

  updateMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const active = this.bgOwners.size > 0;
      navigator.mediaSession.playbackState = active ? 'playing' : 'paused';
      if (active && typeof MediaMetadata !== 'undefined') {
        const track = MUSIC_TRACKS.find((t) => t.id === this.currentTrackId);
        const title = this.isPlaying && track && track.id !== 'silence'
          ? track.name
          : 'Zen Breathing';
        navigator.mediaSession.metadata = new MediaMetadata({
          title,
          artist: 'Zen',
          album: 'Breathing Sanctuary'
        });
      }
    } catch (_) {}
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  getState() {
    const activeLayers = Object.entries(this.layerLevels)
      .filter(([, level]) => level > 0.01)
      .map(([id]) => id);
    return {
      isPlaying: this.isPlaying,
      isMuted: this.isMuted,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      currentTrackId: this.currentTrackId,
      layerLevels: { ...this.layerLevels },
      activeLayers,
      voiceEnabled: this.voiceEnabled,
      breathCuesEnabled: this.breathCuesEnabled,
      chimeMode: this.chimeMode,
      chimeStyle: this.chimeStyle
    };
  }

  ensureContext() {
    this.setPlaybackAudioSession();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.ctx.addEventListener('statechange', () => {
        if (this.bgOwners.size > 0 && this.ctx && this.ctx.state !== 'running') {
          this.ctx.resume().catch(() => {});
        }
      });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.01;
      this.compressor.release.value = 0.25;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.masterVolume;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;

      this.ambienceBus = this.ctx.createGain();
      this.ambienceBus.gain.value = 0.9;

      this.bellBus = this.ctx.createGain();
      this.bellBus.gain.value = 0.85;

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createReverbImpulse(3.6, 2.4);

      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.42;

      const reverbFilter = this.ctx.createBiquadFilter();
      reverbFilter.type = 'lowpass';
      reverbFilter.frequency.value = 2600;

      // Routing: buses -> dry & wet reverb -> master -> compressor -> speakers
      this.musicBus.connect(this.masterGain);
      this.musicBus.connect(this.reverbSend);

      this.bellBus.connect(this.masterGain);
      this.bellBus.connect(this.reverbSend);

      this.ambienceBus.connect(this.masterGain);

      this.reverbSend.connect(this.reverbNode);
      this.reverbNode.connect(reverbFilter);
      reverbFilter.connect(this.masterGain);

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.generateNoiseBuffers();
    }

    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createReverbImpulse(duration, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = this.ctx.createBuffer(2, length, rate);

    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = (Math.random() * 2 - 1) * env;
        // Soft low-pass smoothing for silky lush tail
        lastOut = lastOut * 0.65 + white * 0.35;
        data[i] = lastOut;
      }
    }
    return impulse;
  }

  generateNoiseBuffers() {
    const rate = this.ctx.sampleRate;
    const seconds = 6;
    const length = rate * seconds;

    // Pink noise (Paul Kellet's filter)
    const pink = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const out = pink.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
        b6 = white * 0.115926;
      }
    }

    // Brown noise
    const brown = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const out = brown.getChannelData(ch);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        out[i] = lastOut * 1.9;
      }
    }

    // White noise
    const whiteBuf = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const out = whiteBuf.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        out[i] = (Math.random() * 2 - 1) * 0.35;
      }
    }

    this.noiseBuffers = { pink, brown, white: whiteBuf };
  }

  createRainPatterBuffer() {
    const rate = 16000;
    const length = rate * 20;
    const buffer = this.ctx.createBuffer(2, length, rate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    const attack = rate * 0.0015;

    // Bake irregular, soft impacts into one loop so rain needs no JavaScript timers.
    for (let onset = Math.round(rate * 0.03); onset < length;) {
      const decay = rate * (0.004 + Math.random() * 0.009);
      const count = Math.ceil(decay * 5);
      const amplitude = 0.13 + 0.57 * Math.random() ** 2;
      const pan = 0.15 + Math.random() * 0.7;
      const leftGain = amplitude * Math.sqrt(1 - pan);
      const rightGain = amplitude * Math.sqrt(pan);
      const pitch = 2 * Math.PI * (550 + Math.random() * 1300) / rate;
      let phase = 0;
      let filtered = 0;

      for (let i = 0; i < count; i++) {
        const noise = Math.random() * 2 - 1;
        filtered += (noise - filtered) * 0.42;
        phase += pitch * (1 - 0.4 * i / count);
        const envelope = Math.min(1, i / attack, (count - 1 - i) / attack) * Math.exp(-i / decay);
        const impact = (0.65 * filtered + 0.18 * Math.sin(phase)) * envelope;
        // Wrap tails across the loop boundary without cutting off a drop.
        const at = (onset + i) % length;
        left[at] += impact * leftGain;
        right[at] += impact * rightGain;
      }

      const gap = Math.random() < 0.26 ? 0.022 + Math.random() * 0.028 : 0.07 + Math.random() * 0.14;
      onset += Math.round(rate * gap);
    }

    return buffer;
  }

  async play() {
    this.ensureContext();
    this.acquireBackgroundAudio('music');
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.startTrack(this.currentTrackId);
    this.syncAllLayers();
    this.updateMediaSession();
    this.emit();
  }

  pause() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    this.stopCurrentTrack();
    this.stopAllLayers();
    this.releaseBackgroundAudio('music');
    this.emit();
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  setTrack(trackId, autoPlay = true) {
    if (!MUSIC_TRACKS.some((t) => t.id === trackId)) return;
    const changed = this.currentTrackId !== trackId;
    this.currentTrackId = trackId;
    if (autoPlay && !this.isPlaying) {
      this.play();
      return;
    }
    if (this.isPlaying && changed) {
      this.stopCurrentTrack();
      this.startTrack(trackId);
      this.updateMediaSession();
    }
    this.emit();
  }

  setMasterVolume(val) {
    this.masterVolume = Math.max(0, Math.min(1, Number(val)));
    if (this.ctx && this.masterGain && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  setMusicVolume(val) {
    this.musicVolume = Math.max(0, Math.min(1, Number(val)));
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.1);
    }
    this.emit();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.ctx && this.masterGain) {
      const target = this.isMuted ? 0 : this.masterVolume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
    this.emit();
  }

  setLayerLevel(layerId, level, autoPlay = true) {
    const clamped = Math.max(0, Math.min(1, Number(level)));
    this.layerLevels[layerId] = clamped;

    if (autoPlay && clamped > 0.01 && !this.isPlaying) {
      this.play();
      return;
    }

    if (this.isPlaying) {
      this.syncLayer(layerId);
    }
    this.emit();
  }

  applyPreset(presetId) {
    const preset = SOUND_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.currentTrackId = preset.track;
    Object.keys(this.layerLevels).forEach((k) => {
      this.layerLevels[k] = preset.layers[k] ?? 0;
    });
    if (!this.isPlaying) {
      this.play();
    } else {
      this.stopCurrentTrack();
      this.startTrack(this.currentTrackId);
      this.syncAllLayers();
      this.emit();
    }
  }

  // ==================== MUSIC GENERATORS ====================

  stopCurrentTrack() {
    this.trackTimers.forEach((id) => clearTimeout(id));
    this.trackTimers = [];

    const now = this.ctx ? this.ctx.currentTime : 0;
    this.trackNodes.forEach(({ node, gain }) => {
      try {
        if (gain && this.ctx) {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setTargetAtTime(0.0001, now, 0.25);
        }
        if (node && typeof node.stop === 'function') {
          node.stop(now + 0.9);
        }
      } catch (_) {}
    });
    this.trackNodes = [];
  }

  scheduleTrackTimer(fn, delayMs) {
    const id = setTimeout(() => {
      this.trackTimers = this.trackTimers.filter((t) => t !== id);
      if (this.isPlaying) fn();
    }, delayMs);
    this.trackTimers.push(id);
    return id;
  }

  startTrack(trackId) {
    if (!this.ctx || trackId === 'silence') return;
    switch (trackId) {
      case 'celestial':
        this.runCelestialDrift();
        break;
      case 'bowls':
        this.runTibetanBowls();
        break;
      case 'solfeggio':
        this.runSolfeggio432();
        break;
      case 'moonlit':
        this.runMoonlitPiano();
        break;
      case 'theta':
        this.runThetaSanctuary();
        break;
      default:
        break;
    }
  }

  /**
   * 1. Celestial Drift: Warm evolving lush pad chords + soft distant chimes
   */
  runCelestialDrift() {
    const chords = [
      [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
      [110.0, 164.81, 220.0, 246.94, 329.63],  // Am9
      [174.61, 220.0, 261.63, 329.63, 392.0],  // Fmaj9
      [146.83, 196.0, 246.94, 329.63, 392.0]   // G6/D
    ];
    const chimeScale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    let chordIndex = 0;

    const playChord = () => {
      if (!this.isPlaying || this.currentTrackId !== 'celestial') return;
      const now = this.ctx.currentTime;
      const notes = chords[chordIndex % chords.length];
      chordIndex++;

      const chordDur = 11.5;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + chordDur * 0.45);
      filter.frequency.exponentialRampToValueAtTime(380, now + chordDur);
      filter.Q.value = 0.7;

      const chordGain = this.ctx.createGain();
      chordGain.gain.setValueAtTime(0.0001, now);
      chordGain.gain.linearRampToValueAtTime(0.16, now + 3.6);
      chordGain.gain.setValueAtTime(0.16, now + chordDur - 4.0);
      chordGain.gain.linearRampToValueAtTime(0.0001, now + chordDur);

      filter.connect(chordGain);
      chordGain.connect(this.musicBus);

      notes.forEach((freq, idx) => {
        // Two gently detuned warm oscillators per note
        [-0.35, 0.35].forEach((detuneHz, pairIdx) => {
          const osc = this.ctx.createOscillator();
          osc.type = pairIdx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = freq + detuneHz;

          const voiceGain = this.ctx.createGain();
          voiceGain.gain.value = (idx === 0 ? 0.28 : 0.16) * (pairIdx === 0 ? 1 : 0.38);

          osc.connect(voiceGain);
          voiceGain.connect(filter);
          osc.start(now);
          osc.stop(now + chordDur + 0.3);
          this.trackNodes.push({ node: osc, gain: chordGain });
        });
      });

      this.scheduleTrackTimer(playChord, 8600);
    };

    const playSparkle = () => {
      if (!this.isPlaying || this.currentTrackId !== 'celestial') return;
      const freq = chimeScale[Math.floor(Math.random() * chimeScale.length)];
      this.triggerSoftPluck(freq, 0.042, 4.8);
      this.scheduleTrackTimer(playSparkle, 3400 + Math.random() * 4800);
    };

    playChord();
    this.scheduleTrackTimer(playSparkle, 2200);
  }

  /**
   * 2. Tibetan Singing Bowls: Warm sub-drone + authentic resonant metallic bowls
   */
  runTibetanBowls() {
    const now = this.ctx.currentTime;
    // Soft continuous sanctuary hum
    const droneFreqs = [108, 162];
    droneFreqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.08 : 0.04, now + 3.0);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      this.trackNodes.push({ node: osc, gain: g });
    });

    const bowlFundamentals = [174, 216, 256, 288, 324, 384, 432];
    const strikeNext = () => {
      if (!this.isPlaying || this.currentTrackId !== 'bowls') return;
      const f = bowlFundamentals[Math.floor(Math.random() * bowlFundamentals.length)];
      this.triggerSingingBowl(f, 0.17, 10.5, this.musicBus);
      this.scheduleTrackTimer(strikeNext, 5400 + Math.random() * 5200);
    };

    strikeNext();
  }

  /**
   * 3. 432 Hz Deep Stillness: Breathing harmonic drone tuned to A=432 Hz
   */
  runSolfeggio432() {
    const now = this.ctx.currentTime;
    const harmonics = [
      { freq: 108, amp: 0.15, pan: 0, lfoRate: 0.07 },
      { freq: 216, amp: 0.11, pan: -0.25, lfoRate: 0.09 },
      { freq: 324, amp: 0.075, pan: 0.25, lfoRate: 0.11 },
      { freq: 432, amp: 0.06, pan: -0.15, lfoRate: 0.06 },
      { freq: 433.1, amp: 0.045, pan: 0.15, lfoRate: 0.08 }, // gentle slow binaural warmth
      { freq: 648, amp: 0.022, pan: 0, lfoRate: 0.05 }
    ];

    harmonics.forEach((h) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = h.freq;

      const baseGain = this.ctx.createGain();
      baseGain.gain.setValueAtTime(0.0001, now);
      baseGain.gain.linearRampToValueAtTime(h.amp, now + 4.0);

      // Slow organic breath-like swell LFO
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = h.lfoRate;
      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = h.amp * 0.35;
      lfo.connect(lfoDepth);
      lfoDepth.connect(baseGain.gain);

      const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      if (panner) {
        panner.pan.value = h.pan;
        osc.connect(baseGain);
        baseGain.connect(panner);
        panner.connect(this.musicBus);
      } else {
        osc.connect(baseGain);
        baseGain.connect(this.musicBus);
      }

      osc.start(now);
      lfo.start(now);
      this.trackNodes.push({ node: osc, gain: baseGain });
      this.trackNodes.push({ node: lfo, gain: lfoDepth });
    });
  }

  /**
   * 4. Moonlit Felt Piano: Intimate sparse D-Dorian pentatonic keys over mist pad
   */
  runMoonlitPiano() {
    const now = this.ctx.currentTime;
    // Soft whisper pad
    [146.83, 220.0, 293.66].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.06 : 0.035, now + 3.5);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      this.trackNodes.push({ node: osc, gain: g });
    });

    // D minor / Dorian mellow scale
    const scale = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    let lastIdx = 3;

    const playNote = () => {
      if (!this.isPlaying || this.currentTrackId !== 'moonlit') return;
      // Step gently near previous note for melodic grace
      const step = Math.floor(Math.random() * 5) - 2;
      lastIdx = Math.max(0, Math.min(scale.length - 1, lastIdx + step));
      const freq = scale[lastIdx];

      this.triggerFeltPianoNote(freq, 0.13 + Math.random() * 0.05);

      // Occasionally add a soft bass or fifth harmony
      if (Math.random() < 0.35) {
        const harmony = scale[Math.max(0, lastIdx - 2)] * 0.5;
        this.triggerFeltPianoNote(harmony, 0.08);
      }

      const pause = Math.random() < 0.25 ? 3600 + Math.random() * 2400 : 1400 + Math.random() * 1900;
      this.scheduleTrackTimer(playNote, pause);
    };

    playNote();
  }

  /**
   * 5. Theta Binaural Sanctuary: 200 Hz L / 206 Hz R (6 Hz Theta) + warm harmonics
   */
  runThetaSanctuary() {
    const now = this.ctx.currentTime;
    const createStereoTone = (freq, panVal, amp) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 3.2);

      if (this.ctx.createStereoPanner) {
        const pan = this.ctx.createStereoPanner();
        pan.pan.value = panVal;
        osc.connect(g);
        g.connect(pan);
        pan.connect(this.musicBus);
      } else {
        osc.connect(g);
        g.connect(this.musicBus);
      }
      osc.start(now);
      this.trackNodes.push({ node: osc, gain: g });
    };

    // Pure 6 Hz theta binaural pair
    createStereoTone(200, -0.95, 0.12);
    createStereoTone(206, 0.95, 0.12);
    // Warm sub and fifth cushion
    createStereoTone(100, 0, 0.09);
    createStereoTone(300, -0.35, 0.045);
    createStereoTone(303, 0.35, 0.045);
  }

  // ==================== INSTRUMENT VOICES ====================

  triggerFeltPianoNote(freq, velocity = 0.14) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 5.2;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.2, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 2.4);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(velocity, now + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    // Fundamental + soft 2nd harmonic
    [1, 2].forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq * mult;
      const g = this.ctx.createGain();
      g.gain.value = idx === 0 ? 1.0 : 0.18;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    });

    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    filter.connect(env);
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 0.55;
      env.connect(pan);
      pan.connect(this.musicBus);
    } else {
      env.connect(this.musicBus);
    }
  }

  triggerSoftPluck(freq, amp = 0.05, dur = 4.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(amp, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    osc.connect(env);
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 0.7;
      env.connect(pan);
      pan.connect(this.musicBus);
    } else {
      env.connect(this.musicBus);
    }
    osc.start(now);
    osc.stop(now + dur + 0.1);
  }

  triggerSingingBowl(fundamental = 256, volume = 0.22, duration = 9.0, dest = null) {
    this.ensureContext();
    const targetBus = dest || this.bellBus;
    const now = this.ctx.currentTime;

    // Authentic singing bowl partials with slight beating shimmer
    const partials = [
      { ratio: 1.0, amp: 1.0, decay: duration, beat: 0.7 },
      { ratio: 2.756, amp: 0.36, decay: duration * 0.65, beat: 1.1 },
      { ratio: 5.404, amp: 0.14, decay: duration * 0.38, beat: 0 },
      { ratio: 8.93, amp: 0.04, decay: duration * 0.2, beat: 0 }
    ];

    partials.forEach((p) => {
      const freqs = p.beat ? [fundamental * p.ratio, fundamental * p.ratio + p.beat] : [fundamental * p.ratio];
      freqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;

        const g = this.ctx.createGain();
        const peak = (volume * p.amp) / freqs.length;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

        osc.connect(g);
        g.connect(targetBus);
        osc.start(now);
        osc.stop(now + p.decay + 0.15);
      });
    });
  }

  playBell(style = 'single') {
    this.ensureContext();
    if (style === 'complete') {
      this.triggerSingingBowl(256, 0.24, 9.5, this.bellBus);
      setTimeout(() => this.triggerSingingBowl(324, 0.18, 8.5, this.bellBus), 1150);
      setTimeout(() => this.triggerSingingBowl(384, 0.15, 10.0, this.bellBus), 2400);
    } else if (style === 'interval') {
      this.triggerSingingBowl(324, 0.16, 7.0, this.bellBus);
    } else {
      this.triggerSingingBowl(256, 0.22, 8.5, this.bellBus);
    }
  }

  stopBreathCue() {
    if (!this.ctx || !this.activeBreathCueNodes.length) {
      this.activeBreathCueNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    this.activeBreathCueNodes.forEach(({ node, gain }) => {
      try {
        if (gain) {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setTargetAtTime(0.0001, now, 0.08);
        }
        if (node && typeof node.stop === 'function') {
          node.stop(now + 0.35);
        }
      } catch (_) {}
    });
    this.activeBreathCueNodes = [];
  }

  setChimeMode(mode) {
    if (!CHIME_MODES.some((m) => m.id === mode)) return;
    this.chimeMode = mode;
    this.breathCuesEnabled = mode !== 'off';
    if (mode === 'off') this.stopBreathCue();
    this.emit();
  }

  setChimeStyle(style) {
    if (!CHIME_STYLES.some((s) => s.id === style)) return;
    this.chimeStyle = style;
    this.emit();
  }

  previewChime(style = this.chimeStyle) {
    if (this.isMuted) return;
    this.ensureContext();
    const prevMode = this.chimeMode;
    const prevStyle = this.chimeStyle;
    this.chimeMode = 'phase';
    this.chimeStyle = style;
    this.playBreathCue('exhale', 1.6, true);
    this.chimeMode = prevMode;
    this.chimeStyle = prevStyle;
  }

  playBreathCue(phase, durationSec = 4, isCycleEnd = false) {
    if (!this.breathCuesEnabled || this.chimeMode === 'off' || this.isMuted) return;
    if (this.chimeMode === 'cycle' && !isCycleEnd) return;

    this.ensureContext();
    this.stopBreathCue();

    const style = this.chimeStyle;
    const now = this.ctx.currentTime;

    if (style === 'bowl') {
      const pitchMap = {
        inhale: 288,
        inhale2: 324,
        hold: 360,
        exhale: 240,
        holdEmpty: 216
      };
      const freq = isCycleEnd ? 256 : (pitchMap[phase] || 288);
      const dur = isCycleEnd ? 5.2 : 3.2;
      this.triggerSingingBowl(freq, isCycleEnd ? 0.14 : 0.095, dur, this.bellBus);
      if (isCycleEnd) {
        setTimeout(() => {
          if (!this.isMuted) this.triggerSingingBowl(384, 0.08, 4.2, this.bellBus);
        }, 160);
      }
      return;
    }

    if (style === 'wood') {
      const pitchMap = {
        inhale: 540,
        inhale2: 640,
        hold: 460,
        exhale: 390,
        holdEmpty: 330
      };
      const playTap = (freq, delay = 0, vol = 0.16) => {
        const t = now + delay;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * 1.18, t);
        osc.frequency.exponentialRampToValueAtTime(freq, t + 0.025);

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq * 1.35;
        bp.Q.value = 3.2;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);

        osc.connect(bp);
        bp.connect(g);
        g.connect(this.bellBus);
        osc.start(t);
        osc.stop(t + 0.22);
      };
      const f = pitchMap[phase] || 440;
      playTap(f, 0, 0.16);
      if (isCycleEnd) playTap(f * 1.25, 0.16, 0.13);
      return;
    }

    if (style === 'drop') {
      const pitchMap = {
        inhale: 587.33,
        inhale2: 698.46,
        hold: 523.25,
        exhale: 440.0,
        holdEmpty: 392.0
      };
      const f = pitchMap[phase] || 523.25;
      const playDrop = (freq, delay = 0) => {
        const t = now + delay;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 0.72, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.09);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);

        osc.connect(g);
        g.connect(this.bellBus);
        osc.start(t);
        osc.stop(t + 0.38);
      };
      playDrop(f, 0);
      if (isCycleEnd) playDrop(f * 1.25, 0.18);
      return;
    }

    if (style === 'breath') {
      const dur = Math.max(0.8, Math.min(14, Number(durationSec) || 4));
      if (phase === 'inhale' || phase === 'inhale2' || phase === 'exhale') {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffers.pink;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 1.4;
        if (phase === 'exhale') {
          filter.frequency.setValueAtTime(760, now);
          filter.frequency.exponentialRampToValueAtTime(280, now + dur);
        } else {
          filter.frequency.setValueAtTime(300, now);
          filter.frequency.exponentialRampToValueAtTime(840, now + dur);
        }

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.22, now + Math.min(0.6, dur * 0.25));
        g.gain.setValueAtTime(0.2, now + Math.max(0.3, dur * 0.72));
        g.gain.linearRampToValueAtTime(0.0001, now + dur);

        src.connect(filter);
        filter.connect(g);
        g.connect(this.bellBus);
        src.start(now);
        src.stop(now + dur + 0.08);
        this.activeBreathCueNodes.push({ node: src, gain: g });
      } else {
        // Gentle warm stillness hum for hold / empty rest phases
        const baseFreq = phase === 'hold' ? 293.66 : 220.0;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = baseFreq;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.045, now + Math.min(0.5, dur * 0.2));
        g.gain.setValueAtTime(0.042, now + Math.max(0.3, dur * 0.78));
        g.gain.linearRampToValueAtTime(0.0001, now + dur);

        osc.connect(g);
        g.connect(this.bellBus);
        osc.start(now);
        osc.stop(now + dur + 0.08);
        this.activeBreathCueNodes.push({ node: osc, gain: g });
      }
      if (isCycleEnd) {
        this.triggerSingingBowl(324, 0.08, 3.6, this.bellBus);
      }
      return;
    }

    // Default: 'soft' warm rising/falling harmonic chime
    const freqMap = {
      inhale: [293.66, 392.0],   // warm rising D4 -> G4
      inhale2: [392.0, 440.0],   // gentle top-up sip
      hold: [392.0, 392.0],      // steady calm G4
      exhale: [329.63, 246.94],  // soft descending E4 -> B3
      holdEmpty: [246.94, 246.94]
    };
    const [f1, f2] = freqMap[phase] || [329.63, 329.63];
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + 0.55);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(isCycleEnd ? 0.09 : 0.068, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isCycleEnd ? 1.8 : 1.15));

    osc.connect(g);
    g.connect(this.bellBus);
    osc.start(now);
    osc.stop(now + 1.9);

    if (isCycleEnd) {
      const harm = this.ctx.createOscillator();
      harm.type = 'sine';
      harm.frequency.value = 523.25;
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.0001, now + 0.14);
      hg.gain.linearRampToValueAtTime(0.055, now + 0.24);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
      harm.connect(hg);
      hg.connect(this.bellBus);
      harm.start(now + 0.14);
      harm.stop(now + 2.2);
    }
  }

  playRippleChime() {
    if (this.isMuted) return;
    this.ensureContext();
    const notes = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    osc.connect(g);
    g.connect(this.bellBus);
    osc.start(now);
    osc.stop(now + 2.5);
  }

  // ==================== NATURE SOUNDSCAPE LAYERS ====================

  syncAllLayers() {
    AMBIENT_LAYERS.forEach((l) => this.syncLayer(l.id));
  }

  stopAllLayers() {
    Object.keys(this.layerStates).forEach((id) => this.stopLayer(id));
  }

  syncLayer(layerId) {
    if (!this.ctx) return;
    const level = this.layerLevels[layerId] || 0;
    const existing = this.layerStates[layerId];

    if (level <= 0.01) {
      if (existing) this.stopLayer(layerId);
      return;
    }

    if (!existing) {
      this.startLayer(layerId, level);
    } else {
      existing.gain.gain.setTargetAtTime(level * existing.scale, this.ctx.currentTime, 0.15);
    }
  }

  stopLayer(layerId) {
    const state = this.layerStates[layerId];
    if (!state) return;
    delete this.layerStates[layerId];
    const now = this.ctx ? this.ctx.currentTime : 0;
    if (state.timers) state.timers.forEach((t) => clearTimeout(t));
    if (state.gain && this.ctx) {
      state.gain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
    state.nodes.forEach((n) => {
      try {
        if (typeof n.stop === 'function') n.stop(now + 0.6);
      } catch (_) {}
    });
  }

  startLayer(layerId, level) {
    const now = this.ctx.currentTime;
    const nodes = [];
    const timers = [];
    const outGain = this.ctx.createGain();
    let scale = 0.6;

    if (layerId === 'rain') {
      scale = 0.55;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffers.pink;
      src.loop = true;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 380;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2900;

      const bedGain = this.ctx.createGain();
      bedGain.gain.value = 0.6;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(bedGain);
      bedGain.connect(outGain);
      src.start(now);
      nodes.push(src);

      const patter = this.ctx.createBufferSource();
      this.noiseBuffers.rainPatter ??= this.createRainPatterBuffer();
      patter.buffer = this.noiseBuffers.rainPatter;
      patter.loop = true;
      patter.connect(outGain);
      patter.start(now, Math.random() * patter.buffer.duration);
      nodes.push(patter);
    } else if (layerId === 'ocean') {
      scale = 0.65;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffers.pink;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      lp.Q.value = 0.8;

      const waveGain = this.ctx.createGain();
      waveGain.gain.value = 0.55;

      // Slow ocean surf swell LFO (~11s wave period)
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.085;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.36;
      lfo.connect(lfoGain);
      lfoGain.connect(waveGain.gain);

      // Filter brightness swells with wave crest
      const filterLfoGain = this.ctx.createGain();
      filterLfoGain.gain.value = 340;
      lfo.connect(filterLfoGain);
      filterLfoGain.connect(lp.frequency);

      src.connect(lp);
      lp.connect(waveGain);
      waveGain.connect(outGain);
      src.start(now);
      lfo.start(now);
      nodes.push(src, lfo);
    } else if (layerId === 'forest') {
      scale = 0.5;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffers.pink;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      bp.Q.value = 1.6;

      // Gentle swaying pine breeze LFO
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.12;
      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 260;
      lfo.connect(lfoDepth);
      lfoDepth.connect(bp.frequency);

      src.connect(bp);
      bp.connect(outGain);
      src.start(now);
      lfo.start(now);
      nodes.push(src, lfo);

      // Soft distant night cricket chirp
      const cricketLoop = () => {
        if (!this.layerStates.forest) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 4150 + Math.random() * 240;
        const cg = this.ctx.createGain();
        const peak = 0.009 * (this.layerLevels.forest || 0);
        cg.gain.setValueAtTime(0.0001, t);
        for (let p = 0; p < 3; p++) {
          const offset = p * 0.075;
          cg.gain.linearRampToValueAtTime(peak, t + offset + 0.015);
          cg.gain.linearRampToValueAtTime(0.0001, t + offset + 0.055);
        }
        osc.connect(cg);
        cg.connect(this.ambienceBus);
        osc.start(t);
        osc.stop(t + 0.35);
        timers.push(setTimeout(cricketLoop, 1800 + Math.random() * 3200));
      };
      timers.push(setTimeout(cricketLoop, 900));
    } else if (layerId === 'hearth') {
      scale = 0.62;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffers.brown;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;

      src.connect(lp);
      lp.connect(outGain);
      src.start(now);
      nodes.push(src);

      // Soft ember crackles
      const crackleLoop = () => {
        if (!this.layerStates.hearth) return;
        const t = this.ctx.currentTime;
        const popSrc = this.ctx.createBufferSource();
        popSrc.buffer = this.noiseBuffers.white;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1800 + Math.random() * 2400;
        hp.Q.value = 2.5;
        const pg = this.ctx.createGain();
        const peak = (0.04 + Math.random() * 0.05) * (this.layerLevels.hearth || 0);
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.linearRampToValueAtTime(peak, t + 0.003);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.025 + Math.random() * 0.02);
        popSrc.connect(hp);
        hp.connect(pg);
        pg.connect(this.ambienceBus);
        popSrc.start(t, Math.random() * 4, 0.06);
        timers.push(setTimeout(crackleLoop, 140 + Math.random() * 680));
      };
      timers.push(setTimeout(crackleLoop, 250));
    } else if (layerId === 'brown') {
      scale = 0.58;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffers.brown;
      src.loop = true;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;

      src.connect(lp);
      lp.connect(outGain);
      src.start(now);
      nodes.push(src);
    }

    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.linearRampToValueAtTime(level * scale, now + 0.9);
    outGain.connect(this.ambienceBus);

    this.layerStates[layerId] = { gain: outGain, nodes, timers, scale };
  }

  // ==================== OPTIONAL SPOKEN GUIDANCE ====================

  setVoiceEnabled(enabled) {
    this.voiceEnabled = Boolean(enabled);
    if (!this.voiceEnabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.emit();
  }

  setBreathCuesEnabled(enabled) {
    this.breathCuesEnabled = Boolean(enabled);
    this.chimeMode = this.breathCuesEnabled ? (this.chimeMode === 'off' ? 'phase' : this.chimeMode) : 'off';
    if (!this.breathCuesEnabled) this.stopBreathCue();
    this.emit();
  }

  speak(text) {
    if (!this.voiceEnabled || !('speechSynthesis' in window) || this.isMuted) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.82;
      utter.pitch = 0.94;
      utter.volume = Math.min(0.85, this.masterVolume);
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => /samantha|serena|karen|daniel|google uk|natural/i.test(v.name) && v.lang.startsWith('en'))
        || voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  stopSpeech() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
