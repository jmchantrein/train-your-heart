import { TRANSITION_SOUNDS, AMBIENT_SOUNDS } from './config';

// Moteur audio Web Audio.
// Graphe : sons → [bus de signaux de séance] → transitionGain ─┐
//          ambiance → [voix (fondu)] → ambientGain ───────────┴→ masterGain → sortie
// Chaque volume n'est appliqué qu'à un seul endroit (le gain du bus), avec une courbe perceptive v².

const perceptual = (v) => v * v;
const SMOOTH = 0.05; // constante de temps des changements de volume (évite les clics)

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.levels = { masterMuted: false, transitionVolume: 0.6, transitionMuted: false, ambientVolume: 0.4, ambientMuted: false };
    this.buffers = new Map(); // url → Promise<AudioBuffer>
    this.cues = { synth: 'crystal-bowl', top: null, bottom: null };
    this.ambient = null;
  }

  // ctx injectable (OfflineAudioContext pour les tests de niveau).
  init(ctx = null) {
    if (!this.ctx) {
      // iOS : sans cela, le bouton silencieux coupe le son Web Audio.
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* non supporté */ }
      this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.transitionGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.transitionGain.connect(this.master);
      this.ambientGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.cueBus = this.newCueBus();
      this.noise = this.makeNoise(4);
      this.applyLevels(true);
    }
    if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
    return this;
  }

  // Horloge de référence (secondes) : ce que l'on entend maintenant.
  // getOutputTimestamp tient compte de la latence de sortie et s'interpole finement entre deux blocs audio.
  now() {
    const c = this.ctx;
    if (!c) return performance.now() / 1000;
    if (c.state === 'running' && c.getOutputTimestamp) {
      const ts = c.getOutputTimestamp();
      if (ts.contextTime > 0 && ts.performanceTime > 0) {
        const extra = (performance.now() - ts.performanceTime) / 1000;
        if (extra >= 0 && extra < 0.2) return ts.contextTime + extra;
      }
    }
    return c.currentTime;
  }

  // ---------------------------------------------------------------- volumes
  setLevels(levels) {
    this.levels = { ...this.levels, ...levels };
    this.applyLevels();
  }

  applyLevels(immediate = false) {
    if (!this.ctx) return;
    const l = this.levels;
    const set = (param, v) => {
      if (immediate) param.setValueAtTime(v, this.ctx.currentTime);
      else param.setTargetAtTime(v, this.ctx.currentTime, SMOOTH);
    };
    set(this.master.gain, l.masterMuted ? 0 : 1);
    set(this.transitionGain.gain, l.transitionMuted ? 0 : perceptual(l.transitionVolume));
    set(this.ambientGain.gain, l.ambientMuted ? 0 : perceptual(l.ambientVolume));
  }

  // ---------------------------------------------------------------- sons de transition
  makeNoise(seconds) {
    const len = Math.floor(seconds * this.ctx.sampleRate);
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  // Bus des signaux programmés d'une séance : on l'abandonne pour annuler d'un coup tout ce qui est programmé.
  newCueBus() {
    const bus = this.ctx.createGain();
    bus.connect(this.transitionGain);
    return bus;
  }

  cancelCues() {
    if (!this.ctx) return;
    const old = this.cueBus;
    old.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    setTimeout(() => old.disconnect(), 300);
    this.cueBus = this.newCueBus();
  }

  // Son synthétisé, programmé à l'instant `when` (horloge audio).
  playSynth(key, when, isTop = true, dest = this.transitionGain, level = 1) {
    const config = TRANSITION_SOUNDS[key];
    if (!config) return;
    const ctx = this.ctx;
    const t0 = Math.max(when, ctx.currentTime);
    const baseFreq = isTop ? config.baseFreq : config.baseFreq * 0.8;
    const attack = config.type === 'noise' ? 0.3 : 0.02;
    const decay = config.type === 'bowl' ? 0.5 : 0.2;
    const sustain = config.type === 'bowl' ? 0.7 : 0.4;
    const release = (config.type === 'bowl' ? 5 : 3) * (config.releaseScale || 1);

    config.harmonics.forEach((harmonic, i) => {
      const gain = ctx.createGain();
      const vol = (level * 0.5) / (i + 1);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + attack);
      gain.gain.linearRampToValueAtTime(vol * sustain, t0 + attack + decay);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + release);
      gain.connect(dest);

      if (config.type === 'noise') {
        const src = ctx.createBufferSource();
        src.buffer = this.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200 + Math.random() * 100, t0);
        src.connect(filter);
        filter.connect(gain);
        src.start(t0, Math.random() * 2);
        src.stop(t0 + release);
      } else {
        const osc = ctx.createOscillator();
        osc.type = config.type === 'bell' || config.type === 'wood' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseFreq * harmonic, t0);
        osc.connect(gain);
        osc.start(t0);
        osc.stop(t0 + release + 0.1);
      }
    });
  }

  playBuffer(buffer, when, dest = this.transitionGain) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(dest);
    src.start(Math.max(when, this.ctx.currentTime));
  }

  // Décodage (mis en cache) d'un son personnel, joué ensuite à l'échantillon près.
  loadBuffer(url) {
    if (!url || !this.ctx) return Promise.resolve(null);
    if (!this.buffers.has(url)) {
      this.buffers.set(url, fetch(url)
        .then((r) => r.arrayBuffer())
        .then((data) => new Promise((resolve, reject) => this.ctx.decodeAudioData(data, resolve, reject)))
        .catch((e) => { console.error('Son personnel illisible :', e); return null; }));
    }
    return this.buffers.get(url);
  }

  // Configure les signaux de séance (son synthétisé, ou sons personnels haut/bas une fois décodés).
  async setCues({ synth, topUrl, bottomUrl }) {
    this.cues.synth = synth;
    const [top, bottom] = await Promise.all([this.loadBuffer(topUrl), this.loadBuffer(bottomUrl)]);
    this.cues.top = top;
    this.cues.bottom = bottom;
  }

  playCue(isTop, when) {
    const buffer = isTop ? this.cues.top : this.cues.bottom;
    if (buffer) this.playBuffer(buffer, when, this.cueBus);
    else this.playSynth(this.cues.synth, when, isTop, this.cueBus);
  }

  // Gong de fin : bol grave, longue résonance.
  playGong(when) {
    this.playSynth('singing-bowl-deep', when, true, this.cueBus, 1.2);
    this.playSynth('tibetan-bowl', when + 0.05, false, this.cueBus, 0.5);
  }

  // ---------------------------------------------------------------- ambiances
  // Une « voix » d'ambiance a son propre gain de fondu : l'ancienne s'éteint pendant que la nouvelle monte.
  startAmbient({ key, url }, fadeIn = 1.5) {
    if (!this.ctx) return;
    if (this.ambient && this.ambient.id === (url || key)) {
      this.ambient.fadeTo(1, fadeIn);
      return;
    }
    this.stopAmbient(1);
    const voice = new AmbientVoice(this, url || key);
    if (url) voice.playMedia(url);
    else if (AMBIENT_SOUNDS[key]) voice.playSynth(AMBIENT_SOUNDS[key]);
    else return;
    voice.fadeTo(1, fadeIn);
    this.ambient = voice;
  }

  fadeAmbient(value, seconds) { this.ambient?.fadeTo(value, seconds); }

  stopAmbient(fade = 1) {
    this.ambient?.stop(fade);
    this.ambient = null;
  }

  suspend() { if (this.ctx?.state === 'running') return this.ctx.suspend(); }
  resume() { if (this.ctx?.state === 'suspended') return this.ctx.resume(); }
}

class AmbientVoice {
  constructor(engine, id) {
    this.engine = engine;
    this.ctx = engine.ctx;
    this.id = id;
    this.bus = this.ctx.createGain();
    this.bus.gain.value = 0; // le setter met aussi à jour la valeur lue par fadeTo (setValueAtTime ne le fait pas)
    this.bus.connect(engine.ambientGain);
    this.nodes = [];
    this.timers = [];
    this.media = null;
  }

  fadeTo(value, seconds) {
    const g = this.bus.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(value, t + Math.max(0.01, seconds));
  }

  stop(fade) {
    this.fadeTo(0, fade);
    const cleanup = () => {
      this.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* déjà arrêté */ } });
      this.timers.forEach(clearTimeout);
      this.media?.pause();
      this.bus.disconnect();
    };
    setTimeout(cleanup, fade * 1000 + 100);
  }

  // Fichier personnel : élément <audio> routé dans Web Audio (volume et fondus fonctionnent aussi sur iPhone),
  // lu en flux : pas de décodage complet en mémoire pour les longues pistes.
  playMedia(url) {
    const el = new Audio();
    el.src = url;
    el.loop = true;
    el.crossOrigin = 'anonymous';
    this.ctx.createMediaElementSource(el).connect(this.bus);
    el.play().catch((e) => console.error('Ambiance personnelle :', e));
    this.media = el;
  }

  playSynth(config) {
    const ctx = this.ctx, now = ctx.currentTime;
    const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, now); this.nodes.push(o); return o; };
    const gain = (v, dest) => { const g = ctx.createGain(); g.gain.setValueAtTime(v, now); g.connect(dest); return g; };
    // Modulation : un LFO de sortie ±1 passe par un gain = amplitude voulue, ajouté à la valeur de base.
    const modulate = (param, rate, depth) => { const l = osc('sine', rate); l.connect(gain(depth, param)); l.start(); };

    if (config.type === 'layered-noise') {
      config.layers.forEach((layer) => {
        const src = ctx.createBufferSource();
        src.buffer = this.engine.noise;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = layer.filter;
        filter.frequency.setValueAtTime(layer.freq, now);
        if (layer.Q) filter.Q.setValueAtTime(layer.Q, now);
        if (config.modulation) modulate(filter.frequency, config.modulation.rate, layer.freq * config.modulation.depth);
        src.connect(filter);
        filter.connect(gain(layer.gain, this.bus));
        src.start(now, Math.random() * 4);
        this.nodes.push(src);
      });
      if (config.birds) this.repeat(config.birds.interval, 1500, () => this.chirp(config.birds.freqRange));
      if (config.waterDrop) this.repeat(config.waterDrop.interval, 2000, () => this.drop());
      if (config.crickets) {
        // Stridulation : volume qui oscille entre 0 et `level` à `rate` Hz.
        const level = 0.03;
        const g = gain(level / 2, this.bus);
        const c = osc('sine', config.crickets.freq);
        c.connect(g);
        c.start();
        modulate(g.gain, config.crickets.rate, level / 2);
      }
    } else if (config.type === 'drone') {
      config.frequencies.forEach((freq, i) => {
        const g = gain(0.25 / (i + 1), this.bus);
        const o = osc(config.waveform, freq);
        o.connect(g);
        o.start();
        modulate(g.gain, 0.02 + i * 0.01, 0.15 / (i + 1));
      });
    } else if (config.type === 'binaural') {
      [[-1, config.baseFreq], [1, config.baseFreq + config.beatFreq]].forEach(([pan, freq]) => {
        const p = ctx.createStereoPanner();
        p.pan.setValueAtTime(pan, now);
        p.connect(this.bus);
        const o = osc('sine', freq);
        o.connect(gain(0.3, p));
        o.start();
      });
    } else if (config.type === 'tone') {
      const base = config.volume || 0.1;
      const g = gain(base, this.bus);
      const o = osc(config.waveform, config.frequency);
      o.connect(g);
      o.start();
      modulate(g.gain, 0.1, base * 0.2); // trémolo doux : ±20 %
    }
  }

  // Événement aléatoire récurrent (intervalle tiré à chaque fois).
  repeat(interval, jitter, fn) {
    const next = () => {
      const id = setTimeout(() => { fn(); next(); }, interval + Math.random() * jitter);
      this.timers.push(id);
      if (this.timers.length > 50) this.timers.splice(0, 40);
    };
    next();
  }

  chirp([lo, hi]) {
    const ctx = this.ctx, t = ctx.currentTime;
    const freq = lo + Math.random() * (hi - lo);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.8, t + 0.15);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.3);
  }

  drop() {
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(800 + Math.random() * 400, t);
    o.frequency.exponentialRampToValueAtTime(200, t + 0.15);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.4);
  }
}

let engine = null;
export const getAudioEngine = () => (engine ??= new AudioEngine());
