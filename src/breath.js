// Horloge de respiration : fonctions pures, sans état ni dépendance au navigateur.
// Tout est dérivé du temps écoulé depuis le début de la séance → aucune dérive possible.


// Phases du cycle, dans l'ordre, en ignorant les rétentions nulles.
export const cyclePhases = (r) => [
  { phase: 'inhale', dur: r.inhale },
  { phase: 'holdIn', dur: r.holdAfterInhale },
  { phase: 'exhale', dur: r.exhale },
  { phase: 'holdOut', dur: r.holdAfterExhale },
].filter((p) => p.dur > 0);

export const cycleDuration = (r) => cyclePhases(r).reduce((sum, p) => sum + p.dur, 0);

// La séance compte un nombre entier de cycles : elle se termine toujours en fin d'expiration (ou de pause).
export const sessionPlan = (r, minutes) => {
  const cycle = cycleDuration(r);
  const cycles = Math.max(1, Math.round((minutes * 60) / cycle));
  return { cycle, cycles, length: cycles * cycle };
};

// Position verticale de l'orbe : -1 (bas) → 1 (haut), courbe sinusoïdale (départ et arrivée en douceur).
export const breathValue = (phase, progress) => {
  switch (phase) {
    case 'inhale': return Math.sin((progress - 0.5) * Math.PI);
    case 'holdIn': return 1;
    case 'exhale': return Math.sin((0.5 - progress) * Math.PI);
    default: return -1;
  }
};

// État de la respiration à l'instant t (secondes depuis le début de la séance).
export const breathAt = (r, t) => {
  const phases = cyclePhases(r);
  const cycle = cycleDuration(r);
  const tc = Math.max(0, t);
  const cycleIndex = Math.floor(tc / cycle);
  let inCycle = tc - cycleIndex * cycle;
  for (const { phase, dur } of phases) {
    if (inCycle < dur) {
      const progress = inCycle / dur;
      return { phase, progress, cycle: cycleIndex, value: breathValue(phase, progress) };
    }
    inCycle -= dur;
  }
  // Arrondi flottant en toute fin de cycle
  const last = phases[phases.length - 1];
  return { phase: last.phase, progress: 1, cycle: cycleIndex, value: breathValue(last.phase, 1) };
};

// Changements de phase dans l'intervalle ]from, to], y compris le départ (t = 0, son « bas » = « inspirez »),
// bornés à la fin de séance (exclue : elle a son propre son, le gong).
// isTop : le son « haut » marque l'arrivée en haut (début de rétention ou d'expiration).
export const transitionsBetween = (r, from, to, sessionLength) => {
  const phases = cyclePhases(r);
  const cycle = cycleDuration(r);
  const out = [];
  const end = Math.min(to, sessionLength);
  let cycleStart = Math.max(0, Math.floor(from / cycle)) * cycle;
  while (cycleStart <= end) {
    let t = cycleStart;
    for (const { phase, dur } of phases) {
      if (t > from && t <= end && t < sessionLength) {
        out.push({ time: t, phase, isTop: phase === 'holdIn' || phase === 'exhale' });
      }
      t += dur;
    }
    cycleStart += cycle;
  }
  return out;
};
