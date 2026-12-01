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
      this.noise = this.makeNoise(6);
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
  // Bruit rose (−3 dB/octave, comme le vent, la pluie ou le ressac), stéréo décorrélé.
  // La fin est fondue dans le début : la boucle n'a pas de raccord audible.
  makeNoise(seconds) {
    const rate = this.ctx.sampleRate, len = Math.floor(seconds * rate), fade = Math.floor(0.05 * rate);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(len + fade);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460;
        b1 = 0.96300 * b1 + w * 0.2965164;
        b2 = 0.57000 * b2 + w * 1.0526913;
        raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2;
      }
      const d = buf.getChannelData(ch);
      d.set(raw.subarray(0, len));
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        d[i] = raw[i] * Math.sqrt(k) + raw[len + i] * Math.sqrt(1 - k);
      }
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
    if (config.type === 'wave') return this.playWave(when, isTop, dest, level);
    const ctx = this.ctx;
    const t0 = Math.max(when, ctx.currentTime);
    const baseFreq = isTop ? config.baseFreq : config.baseFreq * 0.8;
    const attack = config.attack || 0.02;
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

      const osc = ctx.createOscillator();
      osc.type = config.type === 'bell' || config.type === 'wood' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseFreq * harmonic, t0);
      osc.connect(gain);
      osc.start(t0);
      osc.stop(t0 + release + 0.1);
    });
  }

  // Petite vague : le souffle gonfle, s'éclaircit en déferlant, puis se retire en écume.
  // Elle part un peu avant `when` pour déferler au moment du changement de phase.
  // En haut (début d'expiration) elle est plus claire ; en bas, plus sourde.
  playWave(when, isTop, dest, level) {
    const ctx = this.ctx, bright = isTop ? 1 : 0.7, rise = 0.55;
    const t0 = Math.max(when - rise, ctx.currentTime), end = t0 + 3.6;
    const layer = (type, freqs, peak, peakAt, tau) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = 0.5;
      filter.frequency.setValueAtTime(freqs[0], t0);
      filter.frequency.exponentialRampToValueAtTime(freqs[1], t0 + peakAt);
      filter.frequency.exponentialRampToValueAtTime(freqs[2], end);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t0);
      gain.gain.setValueCurveAtTime(swellCurve(peak * level), t0, peakAt);
      gain.gain.setTargetAtTime(0, t0 + peakAt, tau);
      src.connect(filter); filter.connect(gain); gain.connect(dest);
      src.start(t0, Math.random() * 4);
      src.stop(end);
    };
    layer('lowpass', [300 * bright, 1900 * bright, 350], 0.45, rise, 0.55);       // corps de la vague
    layer('highpass', [1500, 2200 * bright, 4000], 0.27, rise + 0.15, 0.8);        // écume qui se retire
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
    this.alive = true;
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
      this.alive = false;
      this.timers.forEach(clearInterval);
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
    const pan = (v, dest = this.bus) => { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(v, now); p.connect(dest); return p; };
    // Modulation : un LFO de sortie ±1 passe par un gain = amplitude voulue, ajouté à la valeur de base.
    const modulate = (param, rate, depth, type = 'sine') => { const l = osc(type, rate); l.connect(gain(depth, param)); l.start(); };
    // Variation d'allure naturelle : deux LFO de périodes sans rapport simple (jamais deux fois le même mouvement).
    const wander = (param, rate, depth) => { modulate(param, rate, depth * 0.6); modulate(param, rate * 1.618, depth * 0.4); };
    // Note de nappe : une sinusoïde et deux voisines à peine désaccordées, à gauche et à droite.
    // Leurs battements très lents font respirer le son, au lieu d'un ton fixe de machine.
    const padNote = (freq, level, dest = this.bus) => {
      [[0, 0.7, 0], [0.07 + Math.random() * 0.05, 0.18, -0.7], [-0.11 - Math.random() * 0.05, 0.18, 0.7]].forEach(([detune, amp, side]) => {
        const o = osc('sine', freq + detune);
        o.connect(gain(level * amp, side ? pan(side, dest) : dest));
        o.start();
      });
    };

    if (config.type === 'layered-noise') {
      const out = gain(1, this.bus);
      if (config.gusts) wander(out.gain, config.gusts.rate, config.gusts.depth);
      config.layers.forEach((layer) => {
        const src = ctx.createBufferSource();
        src.buffer = this.engine.noise;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = layer.filter;
        filter.frequency.setValueAtTime(layer.freq, now);
        if (layer.Q) filter.Q.setValueAtTime(layer.Q, now);
        if (config.modulation) wander(filter.frequency, config.modulation.rate, layer.freq * config.modulation.depth);
        src.connect(filter);
        filter.connect(gain(layer.gain, out));
        src.start(now, Math.random() * 4);
        this.nodes.push(src);
      });
      if (config.birds) this.repeat(config.birds.interval, config.birds.interval * 1.5, () => this.chirp(config.birds.freqRange));
      if (config.waterDrop) this.repeat(config.waterDrop.interval, 2000, () => this.drop());
      if (config.crickets) {
        // Grillons : trains de brèves impulsions (stridulation) séparés de silences, deux insectes à des rythmes différents.
        config.crickets.forEach(({ freq, pulse, chirp, side }) => {
          const level = 0.04;
          const pulsed = gain(0.5, pan(side));          // impulsions : 0 → 1
          modulate(pulsed.gain, pulse, 0.5);
          const gate = gain(0, pulsed);                 // train : ouvert quand le LFO dépasse 0,8 (un cinquième du temps)
          const shaper = ctx.createWaveShaper();
          shaper.curve = Float32Array.from({ length: 41 }, (_, i) => Math.min(1, Math.max(0, (i / 20 - 1 - 0.7) / 0.2)));
          const lfo = osc('sine', chirp);
          lfo.connect(shaper);
          shaper.connect(gain(level, gate.gain));
          lfo.start();
          const c = osc('sine', freq);
          c.connect(gate);
          c.start();
        });
      }
    } else if (config.type === 'surf') {
      this.startSurf();
    } else if (config.type === 'drone') {
      config.frequencies.forEach((freq, i) => {
        const g = gain(1, this.bus);
        padNote(freq, config.level / Math.sqrt(i + 1), g);
        modulate(g.gain, 0.02 + i * 0.01, 0.45); // chaque note enfle et s'efface à son rythme
      });
    } else if (config.type === 'binaural') {
      [[-1, config.baseFreq], [1, config.baseFreq + config.beatFreq]].forEach(([side, freq]) => {
        const o = osc('sine', freq);
        o.connect(gain(0.18, pan(side)));
        o.start();
      });
    } else if (config.type === 'tone') {
      padNote(config.frequency, config.volume || 0.1);
    }
  }

  // ---------------------------------------------------------------- ressac
  // Fond de mer continu + vagues programmées à l'avance sur l'horloge audio. Chaque vague : un grondement qui enfle
  // et s'éclaircit (lame qui approche), le déferlement, puis l'écume qui se retire en sifflant, plus longue à s'éteindre.
  // Durée, force, timbre et position stéréo sont tirés au sort ; deux voix alternent pour que les vagues se chevauchent.
  startSurf() {
    const ctx = this.ctx, now = ctx.currentTime;
    const chain = (type, freq, dest) => {
      const src = ctx.createBufferSource();
      src.buffer = this.engine.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = 0.5;
      filter.frequency.setValueAtTime(freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      src.connect(filter); filter.connect(g); g.connect(dest);
      src.start(now, Math.random() * 5);
      this.nodes.push(src);
      return { filter, gain: g };
    };
    const bed = chain('lowpass', 500, this.bus); // mer au loin
    bed.gain.gain.setValueAtTime(0.1, now);
    this.surf = {
      next: now + 0.2, index: 0,
      voices: [0, 1].map(() => {
        const pan = ctx.createStereoPanner();
        pan.connect(this.bus);
        return { pan, body: chain('lowpass', 250, pan), foam: chain('highpass', 1500, pan) };
      }),
    };
    this.scheduleSurf(now + SURF_AHEAD);
    this.timers.push(setInterval(() => this.alive && this.scheduleSurf(ctx.currentTime + SURF_AHEAD), 2000));
  }

  // Programme les vagues qui commencent avant `until` (horloge audio).
  scheduleSurf(until) {
    const s = this.surf, rnd = (lo, hi) => lo + Math.random() * (hi - lo);
    while (s && s.next < until) {
      const t0 = s.next, v = s.voices[s.index++ % 2];
      const rise = rnd(2.6, 4.2), fall = rnd(5, 7), end = t0 + rise + fall;
      const force = rnd(0.5, 1), bright = rnd(0.8, 1.25);
      const tBreak = t0 + rise;
      // Corps : grave et lointain, puis plus fort et plus clair jusqu'au déferlement
      v.body.gain.gain.setValueCurveAtTime(swellCurve(force * 0.55), t0, rise);
      v.body.gain.gain.setTargetAtTime(0, tBreak, fall / 4.5);
      v.body.filter.frequency.setValueAtTime(220, t0);
      v.body.filter.frequency.exponentialRampToValueAtTime(1500 * bright, tBreak);
      v.body.filter.frequency.exponentialRampToValueAtTime(300, end);
      // Écume : naît au déferlement, s'amincit vers l'aigu en se retirant
      v.foam.gain.gain.setValueCurveAtTime(swellCurve(force * 0.3, 4), t0, rise + 0.25);
      v.foam.gain.gain.setTargetAtTime(0, tBreak + 0.25, fall / 3);
      v.foam.filter.frequency.setValueAtTime(1300, t0);
      v.foam.filter.frequency.setValueAtTime(1300, tBreak);
      v.foam.filter.frequency.exponentialRampToValueAtTime(3200 * bright, end);
      // La vague longe le rivage
      const from = rnd(-0.6, 0.6);
      v.pan.pan.setValueAtTime(from, t0);
      v.pan.pan.linearRampToValueAtTime(from + rnd(-0.35, 0.35), end);
      s.next = t0 + rnd(7.5, 12);
    }
  }

  // Événement aléatoire récurrent (intervalle tiré à chaque fois), jusqu'à l'arrêt de la voix.
  repeat(interval, jitter, fn) {
    setTimeout(() => {
      if (!this.alive) return;
      fn();
      this.repeat(interval, jitter, fn);
    }, interval + Math.random() * jitter);
  }

  // Chant d'oiseau : une courte phrase de 2 à 5 notes sifflées, glissant vers le haut ou le bas, quelque part dans l'espace.
  chirp([lo, hi]) {
    const ctx = this.ctx;
    const base = lo + Math.random() * (hi - lo);
    const level = 0.04 + Math.random() * 0.05;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.bus);
    let t = ctx.currentTime + 0.02;
    for (let n = 2 + Math.floor(Math.random() * 4); n > 0; n--) {
      const dur = 0.06 + Math.random() * 0.08;
      const from = base * (0.9 + Math.random() * 0.2);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(from * (Math.random() < 0.6 ? 1.22 : 0.85), t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + dur * 0.3);
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(pan);
      o.start(t); o.stop(t + dur + 0.02);
      t += dur + 0.03 + Math.random() * 0.09;
    }
  }

  // Goutte d'eau : note brève dont la hauteur monte (la bulle qui se referme), vite éteinte.
  drop() {
    const ctx = this.ctx, t = ctx.currentTime + 0.02;
    const freq = 700 + Math.random() * 900;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 1.6, t + 0.07);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.25);
  }
}

const SURF_AHEAD = 14; // secondes de vagues programmées à l'avance (les minuteries ralentissent en arrière-plan)

// Montée d'une vague : lente d'abord, puis de plus en plus rapide jusqu'au sommet.
const swellCurve = (peak, power = 2.2) => Float32Array.from({ length: 48 }, (_, i) => peak * (i / 47) ** power);

let engine = null;
export const getAudioEngine = () => (engine ??= new AudioEngine());
