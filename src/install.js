import { useSyncExternalStore } from 'react';

// Installation sur l'écran d'accueil (PWA) : l'app s'ouvre ensuite en plein écran, sans barre de navigateur.
// - Android et ordinateur (Chrome, Edge, Samsung Internet…) : le navigateur fournit une invite d'installation,
//   qu'il faut retenir pour la déclencher depuis notre bouton.
//   Sur Android, Chrome ne l'émet qu'après une trentaine de secondes sur la page, et Firefox jamais :
//   en attendant, on affiche la marche à suivre par le menu du navigateur.
// - iPhone / iPad : aucune invite possible, on affiche la marche à suivre (Partager › Sur l'écran d'accueil).
// - Ordinateur sans invite (Firefox, Safari) : pas de bouton.

const hasWindow = typeof window !== 'undefined';
// Déjà lancée depuis l'écran d'accueil : rien à proposer. Lu une fois (le plein écran de la page ne compte pas).
const standalone = hasWindow && (window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true);
// iPadOS se présente comme un Mac : on le reconnaît à son écran tactile.
const ios = hasWindow && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

const android = hasWindow && /Android/.test(navigator.userAgent);

let invite = null; // événement beforeinstallprompt : émis tôt, souvent avant le premier rendu
const listeners = new Set();
const setInvite = (e) => { invite = e; listeners.forEach((fn) => fn()); };
if (hasWindow) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); setInvite(e); });
  window.addEventListener('appinstalled', () => setInvite(null));
}
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// mode : 'prompt' (invite du navigateur), 'ios' ou 'android' (marche à suivre), null (rien à proposer).
export const useInstall = () => {
  const e = useSyncExternalStore(subscribe, () => invite);
  const mode = standalone ? null : e ? 'prompt' : ios ? 'ios' : android ? 'android' : null;
  // Une invite ne sert qu'une fois ; si l'utilisateur refuse, le navigateur en émettra une nouvelle plus tard.
  const prompt = () => { setInvite(null); e?.prompt(); };
  return { mode, prompt };
};
