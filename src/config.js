// Données de l'application : thèmes, rythmes, sons, profil par défaut.
// Les libellés sont bilingues { fr, en } : à afficher avec L() (voir i18n.js).

// ============================================================================
// THEME PRESETS
// ============================================================================
export const THEME_PRESETS = {
  ocean: { name: { fr: 'Océan Profond', en: 'Deep Ocean' }, icon: '🌊', description: { fr: 'Rayons de soleil sous la surface', en: 'Sunbeams under the surface' }, background: 'ocean', foreground: 'none', transitionSound: 'wave-crash', ambientSound: 'ocean-deep' },
  aurora: { name: { fr: 'Aurore Boréale', en: 'Northern Lights' }, icon: '🌌', description: { fr: 'Lumières polaires', en: 'Polar lights' }, background: 'aurora-borealis', foreground: 'none', transitionSound: 'crystal-chime', ambientSound: 'nordic-wind' },
  aurora2: { name: { fr: 'Aurore Réaliste', en: 'Realistic Aurora' }, icon: '🌠', description: { fr: 'Aurore volumétrique', en: 'Volumetric aurora' }, background: 'aurora-borealis-2', foreground: 'none', transitionSound: 'crystal-bowl', ambientSound: 'nordic-wind' },
  jungle: { name: { fr: 'Jungle Tropicale', en: 'Tropical Jungle' }, icon: '🌴', description: { fr: 'Luxuriance foisonnante', en: 'Lush greenery' }, background: 'jungle', foreground: 'none', transitionSound: 'wooden-bell', ambientSound: 'rainforest' },
  desert: { name: { fr: 'Nuit du Désert', en: 'Desert Night' }, icon: '🏜️', description: { fr: 'Voie lactée infinie', en: 'Endless Milky Way' }, background: 'desert-night', foreground: 'none', transitionSound: 'singing-bowl-deep', ambientSound: 'desert-night' },
  cosmos: { name: { fr: 'Cosmos Infini', en: 'Infinite Cosmos' }, icon: '✨', description: { fr: 'Nébuleuses stellaires', en: 'Stellar nebulae' }, background: 'deep-space', foreground: 'none', transitionSound: 'cosmic-chime', ambientSound: 'space-drone' },
  fractal: { name: { fr: 'Fractales', en: 'Fractals' }, icon: '🔮', description: { fr: 'Géométrie hypnotique', en: 'Hypnotic geometry' }, background: 'fractals', foreground: 'none', transitionSound: 'cosmic-chime', ambientSound: 'binaural-theta' },
  static_night: { name: { fr: 'Nuit Calme', en: 'Calm Night' }, icon: '🌑', description: { fr: 'Ambiance statique apaisante', en: 'Soothing still backdrop' }, background: 'static-night', foreground: 'none', transitionSound: 'soft-bell', ambientSound: 'silence-432' },
  static_earth: { name: { fr: 'Terre', en: 'Earth' }, icon: '🟤', description: { fr: 'Tons naturels statiques', en: 'Still natural tones' }, background: 'static-earth', foreground: 'none', transitionSound: 'wooden-bell', ambientSound: 'earth-om' },
  custom_image: { name: { fr: 'Image Perso', en: 'Custom Image' }, icon: '🖼️', description: { fr: 'Votre image de fond', en: 'Your own background image' }, background: 'custom-image', foreground: 'none', transitionSound: 'soft-bell', ambientSound: 'silence-432', isCustom: true },
  custom_video: { name: { fr: 'Vidéo', en: 'Video' }, icon: '🎬', description: { fr: 'Vidéo en fond', en: 'Background video' }, background: 'custom-video', foreground: 'none', transitionSound: 'soft-bell', ambientSound: 'silence-432', isCustom: true },
};

export const ORB_STYLES = {
  'classic': { name: { fr: 'Classique', en: 'Classic' }, icon: '🔮' }, 'crystal': { name: { fr: 'Cristal', en: 'Crystal' }, icon: '💎' },
  'fire': { name: { fr: 'Flamme', en: 'Flame' }, icon: '🔥' }, 'water': { name: { fr: 'Eau', en: 'Water' }, icon: '💧' },
  'lotus': { name: { fr: 'Lotus', en: 'Lotus' }, icon: '🪷' }, 'star': { name: { fr: 'Étoile', en: 'Star' }, icon: '⭐' },
};

export const CURRENT_PROFILE_KEY = 'coherence-current-profile';
export const SAVED_PROFILES_KEY = 'coherence-profiles-v12';
export const QUALITY_OPTIONS = ['auto', 'high', 'eco', 'minimal']; // libellés : tier.<clé> dans locales.js

export const DEFAULT_PROFILE = {
  name: '', theme: 'ocean', // name vide = nom par défaut traduit
  inhale: 4, exhale: 6, holdAfterInhale: 0, holdAfterExhale: 0, duration: 10,
  masterMuted: false, transitionMuted: false, ambientMuted: false,
  transitionSound: 'wave-crash', ambientSound: 'ocean-deep',
  ambientVolume: 0.4, transitionVolume: 0.6,
  multiAmbianceMode: false, selectedAmbiances: ['ocean-deep'],
  background: 'ocean', foreground: 'none', orbStyle: 'classic',
  orbSize: 0.5,
  orbColor: '#8b5cf6',
  showOrb: true,
  showTrace: true, showTimer: true, showInstructions: false, showProgressBar: false,
  quality: 'auto', // auto | high | eco | minimal
  animationSpeed: 0.2,
  customImageUrl: '',
  customVideoUrl: '',
  // Sons personnalisés
  customSoundTop: '', // Son quand l'orbe arrive en haut
  customSoundBottom: '', // Son quand l'orbe arrive en bas
  customAmbientSound: '', // Son d'ambiance personnalisé
};

// ============================================================================
// ENHANCED SOUND CONFIGURATIONS
// ============================================================================
export const TRANSITION_SOUNDS = {
  'tibetan-bowl': { name: { fr: 'Bol tibétain', en: 'Tibetan bowl' }, baseFreq: 174, harmonics: [1, 2, 3, 4.5], type: 'bowl' },
  'singing-bowl-deep': { name: { fr: 'Bol grave', en: 'Deep bowl' }, baseFreq: 110, harmonics: [1, 2, 3, 5], type: 'bowl' },
  'crystal-bowl': { name: { fr: 'Bol cristal', en: 'Crystal bowl' }, baseFreq: 528, harmonics: [1, 2, 1.5], type: 'crystal' },
  'soft-bell': { name: { fr: 'Clochette', en: 'Small bell' }, baseFreq: 432, harmonics: [1, 2.5, 4], type: 'bell' },
  'crystal-chime': { name: { fr: 'Carillon', en: 'Chime' }, baseFreq: 880, harmonics: [1, 1.25, 1.5], type: 'chime' },
  'wave-crash': { name: { fr: 'Vague', en: 'Wave' }, type: 'wave' },
  'wooden-bell': { name: { fr: 'Cloche bois', en: 'Wooden bell' }, baseFreq: 196, harmonics: [1, 1.5, 2.2], type: 'wood' },
  'cosmic-chime': { name: { fr: 'Cosmique', en: 'Cosmic' }, baseFreq: 396, harmonics: [1, 1.5, 2.25], type: 'cosmic', attack: 0.12 }, // quintes empilées
};

export const AMBIENT_SOUNDS = {
  'ocean-deep': { name: { fr: 'Bord de mer', en: 'Seashore' }, icon: '🌊', type: 'surf' },
  'nordic-wind': { name: { fr: 'Vent polaire', en: 'Polar wind' }, icon: '❄️', type: 'layered-noise', layers: [
    { filter: 'bandpass', freq: 450, Q: 1.2, gain: 0.6 },
    { filter: 'bandpass', freq: 1100, Q: 2.5, gain: 0.18 },
  ], modulation: { rate: 0.07, depth: 0.35 }, gusts: { rate: 0.05, depth: 0.5 } },
  'rainforest': { name: { fr: 'Forêt tropicale', en: 'Rainforest' }, icon: '🌴', type: 'layered-noise', layers: [
    { filter: 'highpass', freq: 1200, gain: 0.38 },
    { filter: 'bandpass', freq: 3000, Q: 3, gain: 0.22 },
  ], birds: { interval: 2500, freqRange: [2000, 4000] } },
  'desert-night': { name: { fr: 'Nuit désert', en: 'Desert night' }, icon: '🏜️', type: 'layered-noise', layers: [
    { filter: 'lowpass', freq: 150, gain: 0.1 },
  ], crickets: [{ freq: 4300, pulse: 28, chirp: 1.6, side: -0.5 }, { freq: 4750, pulse: 32, chirp: 2.1, side: 0.6 }] },
  'forest-deep': { name: { fr: 'Forêt profonde', en: 'Deep forest' }, icon: '🌲', type: 'layered-noise', layers: [
    { filter: 'lowpass', freq: 300, gain: 0.1 },
    { filter: 'bandpass', freq: 150, Q: 0.5, gain: 0.08 },
  ] },
  'zen-garden': { name: { fr: 'Jardin zen', en: 'Zen garden' }, icon: '🪷', type: 'layered-noise', layers: [
    { filter: 'bandpass', freq: 2500, Q: 0.8, gain: 0.24 },
  ], waterDrop: { interval: 4000 } },
  'space-drone': { name: { fr: 'Nappe céleste', en: 'Celestial pad' }, icon: '🪐', type: 'drone', frequencies: [110, 165, 220, 247.5, 330], level: 0.07 }, // la, mi, la, si, mi : accord ouvert, sans tension
  'binaural-theta': { name: { fr: 'Binaural 6 Hz', en: 'Binaural 6 Hz' }, icon: '🎧', headphones: true, type: 'binaural', baseFreq: 200, beatFreq: 6 },
  'binaural-alpha': { name: { fr: 'Binaural 10 Hz', en: 'Binaural 10 Hz' }, icon: '🎧', headphones: true, type: 'binaural', baseFreq: 200, beatFreq: 10 },
  'binaural-delta': { name: { fr: 'Binaural 2 Hz', en: 'Binaural 2 Hz' }, icon: '🎧', headphones: true, type: 'binaural', baseFreq: 150, beatFreq: 2 },
  'silence-432': { name: { fr: 'Note tenue 432 Hz', en: 'Held tone 432 Hz' }, icon: '🔔', type: 'tone', frequency: 432, volume: 0.08 },
  'earth-om': { name: { fr: 'Om terrestre', en: 'Earth Om' }, icon: '🕉️', type: 'drone', frequencies: [136.1, 272.2, 408.3], level: 0.09 },
  'solfeggio-528': { name: { fr: 'Note tenue 528 Hz', en: 'Held tone 528 Hz' }, icon: '🔔', type: 'tone', frequency: 528, volume: 0.1 },
  'solfeggio-639': { name: { fr: 'Note tenue 639 Hz', en: 'Held tone 639 Hz' }, icon: '🔔', type: 'tone', frequency: 639, volume: 0.1 },
};

export const RHYTHM_PRESETS = {
  // Cohérence cardiaque : 6 respirations/min (cycle de 10 s)
  'relaxation': { inhale: 4, exhale: 6, holdAfterInhale: 0, holdAfterExhale: 0, name: { fr: 'Relaxation 4/6', en: 'Relaxation 4/6' }, coherence: true },
  'equilibre': { inhale: 5, exhale: 5, holdAfterInhale: 0, holdAfterExhale: 0, name: { fr: 'Équilibre 5/5', en: 'Balance 5/5' }, coherence: true },
  // Autres techniques (≈ 3 à 4 respirations/min)
  'carre': { inhale: 4, exhale: 4, holdAfterInhale: 4, holdAfterExhale: 4, name: { fr: 'Carré 4-4-4-4', en: 'Box 4-4-4-4' } },
  '478': { inhale: 4, exhale: 8, holdAfterInhale: 7, holdAfterExhale: 0, name: { fr: 'Méthode 4-7-8', en: '4-7-8 method' } },
};

export const FOREGROUND_OPTIONS = [
  { key: 'none', name: { fr: 'Aucun', en: 'None' }, icon: '○' },
  { key: 'snow-particles', name: { fr: 'Neige', en: 'Snow' }, icon: '❄️' },
  { key: 'stardust', name: { fr: 'Poussière', en: 'Stardust' }, icon: '✨' },
];
