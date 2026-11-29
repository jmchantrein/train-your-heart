import { sessionPlan, transitionsBetween, breathAt } from './breath';

// Pilote d'une séance : une seule horloge (celle de l'audio), les sons sont programmés à l'avance
// sur cette horloge (précision à l'échantillon, indépendants de l'affichage et de l'onglet en arrière-plan).
// Les méthodes start/pause/resume sont appelées depuis un clic : iOS exige un geste pour démarrer le son.

const LOOKAHEAD = 3;   // secondes programmées à l'avance (> intervalle des minuteries en arrière-plan)
const TICK_MS = 200;
const COUNTDOWN = 3;
const END_FADE = 6;

export class Session {
  constructor(engine, { rhythm, minutes, ambient }, onChange) {
    this.engine = engine;
    this.rhythm = rhythm;
    this.plan = sessionPlan(rhythm, minutes);
    this.ambient = ambient; // { key } ou { url }, null = pas d'ambiance
    this.onChange = onChange;
    this.state = 'idle';
  }

  // Temps de séance en secondes (négatif pendant le décompte), figé en pause.
  time() {
    if (this.state === 'paused' || this.state === 'complete' || this.state === 'idle') return this.frozen ?? 0;
    return this.engine.now() - this.origin;
  }

  snapshot() {
    const t = this.time();
    const b = breathAt(this.rhythm, Math.min(t, this.plan.length - 1e-6));
    return { t, state: this.state, countdown: t < 0 ? Math.ceil(-t) : 0, remaining: Math.max(0, this.plan.length - Math.max(0, t)), ...b, value: t < 0 ? -1 : b.value };
  }

  start() {
    this.engine.init();
    this.engine.cancelCues();
    this.origin = this.engine.now() + COUNTDOWN;
    this.scheduledUntil = -COUNTDOWN - 1;
    this.gongScheduled = false;
    this.setState('running');
    if (this.ambient) this.engine.startAmbient(this.ambient, COUNTDOWN);
    this.loop();
  }

  pause() {
    if (this.state !== 'running') return;
    this.frozen = this.time();
    this.setState('paused');
    this.stopLoop();
    this.engine.cancelCues();
    this.engine.fadeAmbient(0, 0.4);
    // Une fois le fondu terminé, on suspend l'audio : plus aucun calcul pendant la pause.
    this.suspendTimer = setTimeout(() => this.state === 'paused' && this.engine.suspend(), 500);
  }

  resume() {
    if (this.state !== 'paused') return;
    clearTimeout(this.suspendTimer);
    this.engine.init(); // reprend le contexte audio (dans le geste utilisateur)
    this.origin = this.engine.now() - this.frozen;
    this.scheduledUntil = this.frozen;
    this.gongScheduled = false; // un gong programmé avant la pause a été annulé
    this.setState('running');
    this.engine.fadeAmbient(1, 1);
    this.loop();
  }

  stop() {
    this.frozen = this.time();
    this.stopLoop();
    clearTimeout(this.suspendTimer);
    this.engine.cancelCues();
    this.engine.stopAmbient(1);
    this.setState('idle');
  }

  // ------------------------------------------------------------------ interne
  loop() {
    this.stopLoop();
    this.tick();
    this.timer = setInterval(() => this.tick(), TICK_MS);
  }

  stopLoop() { clearInterval(this.timer); }

  tick() {
    if (this.state !== 'running') return;
    const t = this.time();
    const until = t + LOOKAHEAD;
    if (until > this.scheduledUntil) {
      for (const cue of transitionsBetween(this.rhythm, this.scheduledUntil, until, this.plan.length)) {
        this.engine.playCue(cue.isTop, this.origin + cue.time);
      }
      if (!this.gongScheduled && until >= this.plan.length) {
        this.engine.playGong(this.origin + this.plan.length);
        this.gongScheduled = true;
      }
      this.scheduledUntil = until;
    }
    if (t >= this.plan.length) {
      this.frozen = this.plan.length;
      this.stopLoop();
      this.engine.stopAmbient(END_FADE);
      this.setState('complete');
    }
  }

  setState(s) { this.state = s; this.onChange?.(s); }
}
