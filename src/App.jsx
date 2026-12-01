import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Play, Pause, Settings as SettingsIcon, ChevronLeft, Save, Trash2, Check, Heart, Maximize, Minimize, RotateCcw, Home, Download, Share, EllipsisVertical } from 'lucide-react';
import { THEME_PRESETS, DEFAULT_PROFILE, CURRENT_PROFILE_KEY, SAVED_PROFILES_KEY } from './config';
import { useTier, detectGpu } from './gpu';
import { putMedia, useMediaUrl, collectGarbage } from './mediaStore';
import { getAudioEngine } from './audio';
import { Session } from './session';
import { sessionPlan } from './breath';
import { useI18n } from './i18n';
import { useInstall } from './install';
import { Background, Foreground } from './components/Background';
import { Orb } from './components/Orb';
import { SessionSidebar } from './components/Sidebar';
import { Settings } from './components/Settings';

const readJSON = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
};
const writeJSON = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error('Sauvegarde impossible :', e); }
};
const formatTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled;

// Badge d'accueil : état réel du rendu graphique.
const RenderBadge = ({ tier }) => {
  const { t } = useI18n();
  const gpu = detectGpu();
  const q = t(`tier.${tier}`).toLowerCase();
  if (!gpu.webgl) return <span className="inline-block mt-2 px-2 py-1 bg-amber-500/20 text-amber-200 text-xs rounded-sm">{t('badge.noWebgl')}</span>;
  if (gpu.software) return <span className="inline-block mt-2 px-2 py-1 bg-amber-500/20 text-amber-200 text-xs rounded-sm" title={gpu.renderer}>{t('badge.software', { q })}</span>;
  return <span className="inline-block mt-2 px-2 py-1 bg-green-500/20 text-green-300 text-xs rounded-sm" title={gpu.renderer}>{t('badge.gpu', { q })}</span>;
};

export default function App() {
  const { t, L, lang, setLang } = useI18n();
  const [view, setView] = useState('home');
  const [profile, setProfile] = useState(() => ({ ...DEFAULT_PROFILE, ...readJSON(CURRENT_PROFILE_KEY, {}) }));
  const [savedProfiles, setSavedProfiles] = useState(() => readJSON(SAVED_PROFILES_KEY, []));
  const [sessionState, setSessionState] = useState('idle');
  const [hud, setHud] = useState({ countdown: 0, remaining: 0, phase: 'inhale', cycle: 0 });
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [naming, setNaming] = useState(null); // nom en cours de saisie (enregistrer sous…)
  const [confirmDelete, setConfirmDelete] = useState(null);
  const install = useInstall();
  const [installHelp, setInstallHelp] = useState(null); // 'ios' | 'android' : marche à suivre affichée

  const tier = useTier(profile.quality);
  const audio = useMemo(getAudioEngine, []);
  const sessionRef = useRef(null);
  const hideTimer = useRef(null);

  const media = {
    image: useMediaUrl(profile.customImageUrl),
    video: useMediaUrl(profile.customVideoUrl),
    top: useMediaUrl(profile.customSoundTop),
    bottom: useMediaUrl(profile.customSoundBottom),
    ambient: useMediaUrl(profile.customAmbientSound),
  };

  const update = useCallback((key, val) => setProfile((prev) => ({ ...prev, [key]: val })), []);
  const uploadMedia = (key) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { update(key, await putMedia(file)); }
    catch (err) { console.error(err); alert(t('upload.error', { name: file.name, err: err.message || err })); }
  };

  // ------------------------------------------------------------------ persistance
  useEffect(() => { writeJSON(CURRENT_PROFILE_KEY, profile); }, [profile]);
  useEffect(() => { writeJSON(SAVED_PROFILES_KEY, savedProfiles); }, [savedProfiles]);
  useEffect(() => {
    collectGarbage([...readJSON(SAVED_PROFILES_KEY, []), readJSON(CURRENT_PROFILE_KEY, {})]).catch((e) => console.error('Nettoyage médias :', e));
    return () => sessionRef.current?.stop();
  }, []);

  // ------------------------------------------------------------------ audio : volumes et signaux suivent le profil
  useEffect(() => {
    audio.setLevels({
      masterMuted: profile.masterMuted, transitionMuted: profile.transitionMuted, ambientMuted: profile.ambientMuted,
      transitionVolume: profile.transitionVolume, ambientVolume: profile.ambientVolume,
    });
  }, [audio, profile.masterMuted, profile.transitionMuted, profile.ambientMuted, profile.transitionVolume, profile.ambientVolume]);
  useEffect(() => {
    if (audio.ctx) audio.setCues({ synth: profile.transitionSound, topUrl: media.top, bottomUrl: media.bottom });
  }, [audio, profile.transitionSound, media.top, media.bottom]);

  // ------------------------------------------------------------------ séance
  const plan = useMemo(() => sessionPlan(profile, profile.duration), [profile.inhale, profile.exhale, profile.holdAfterInhale, profile.holdAfterExhale, profile.duration]);
  const getFrame = useCallback(() => sessionRef.current?.snapshot() ?? { t: -1, value: -1 }, []);

  // Appelé depuis un clic (iOS : le son doit démarrer dans un geste utilisateur).
  const startSession = () => {
    sessionRef.current?.stop();
    audio.init();
    audio.setCues({ synth: profile.transitionSound, topUrl: media.top, bottomUrl: media.bottom });
    const ambient = media.ambient ? { url: media.ambient } : { key: profile.ambientSound };
    const s = new Session(audio, { rhythm: profile, minutes: profile.duration, ambient }, setSessionState);
    sessionRef.current = s;
    s.start();
    setView('session');
    showControls();
  };
  const togglePause = () => {
    const s = sessionRef.current;
    if (!s) return;
    if (s.state === 'running') s.pause();
    else if (s.state === 'paused') s.resume();
    showControls();
  };
  const stopSession = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setSessionState('idle');
    setView('home');
  };

  // Affichage texte (minuteur, consignes) rafraîchi 5 fois/s ; l'orbe lit l'horloge à chaque image.
  useEffect(() => {
    if (view !== 'session') return;
    const id = setInterval(() => {
      const s = sessionRef.current;
      if (!s) return;
      const snap = s.snapshot();
      setHud((prev) => {
        const next = { countdown: snap.countdown, remaining: Math.ceil(snap.remaining), phase: snap.phase, cycle: snap.cycle };
        return Object.keys(next).every((k) => next[k] === prev[k]) ? prev : next;
      });
    }, 200);
    return () => clearInterval(id);
  }, [view]);

  // Écran allumé pendant la séance (mobile). Le verrou est perdu quand l'onglet passe en arrière-plan.
  useEffect(() => {
    if (sessionState !== 'running' || !('wakeLock' in navigator)) return;
    let lock = null;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => { lock = l; }).catch((e) => console.warn('Wake lock :', e.message));
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => { document.removeEventListener('visibilitychange', acquire); lock?.release(); };
  }, [sessionState]);

  // Contrôles masqués après 3 s d'inactivité, réaffichés par la souris, le doigt ou le clavier.
  const showControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (sessionRef.current?.state === 'running') setControlsVisible(false);
    }, 3000);
  }, []);
  useEffect(() => {
    if (view !== 'session') return;
    const events = ['pointermove', 'pointerdown'];
    events.forEach((e) => window.addEventListener(e, showControls));
    showControls();
    return () => { events.forEach((e) => window.removeEventListener(e, showControls)); clearTimeout(hideTimer.current); };
  }, [view, showControls]);
  useEffect(() => { if (sessionState !== 'running') setControlsVisible(true); else showControls(); }, [sessionState, showControls]);

  // ------------------------------------------------------------------ plein écran et raccourcis clavier
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFullscreen = async () => {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); }
    catch (e) { console.warn('Plein écran :', e.message); }
  };
  // Un seul écouteur, stable : il lit les actions courantes dans une ref. (Réenregistrer l'écouteur à chaque rendu
  // perd des touches : un rendu peut survenir pendant la diffusion de l'événement.)
  const keyActions = useRef({});
  keyActions.current = { togglePause, stopSession, toggleFullscreen, toggleMute: () => update('masterMuted', !profile.masterMuted) };
  useEffect(() => {
    if (view !== 'session') return;
    const onKey = (e) => {
      const a = keyActions.current;
      showControls();
      if (e.target.closest?.('input, textarea, [role="slider"]')) return;
      if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); a.togglePause(); }
      else if (e.key === 'Escape' && !document.fullscreenElement) a.stopSession();
      else if (e.key === 'f' && canFullscreen) a.toggleFullscreen();
      else if (e.key === 'm') a.toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, showControls]);

  const fullscreenButton = (className, size = 20) => canFullscreen && (
    <button onClick={toggleFullscreen} className={className} aria-label={t(isFullscreen ? 'fullscreen.exit' : 'fullscreen.enter')}>
      {isFullscreen ? <Minimize size={size} /> : <Maximize size={size} />}
    </button>
  );

  // ------------------------------------------------------------------ profils
  const savedMatch = savedProfiles.find((p) => p.id === profile.id);
  const saveAs = () => {
    const name = (naming || '').trim() || t('profile.default', { n: savedProfiles.length + 1 });
    const p = { ...profile, name, id: Date.now() };
    setSavedProfiles((list) => [...list, p]);
    setProfile(p);
    setNaming(null);
  };
  const updateSaved = () => setSavedProfiles((list) => list.map((p) => (p.id === profile.id ? { ...profile } : p)));
  const loadProfile = (p) => { setProfile({ ...DEFAULT_PROFILE, ...p }); setView('home'); };

  const background = (paused = false) => (
    <>
      <Background type={profile.background} animationSpeed={profile.animationSpeed} customImageUrl={media.image} customVideoUrl={media.video} tier={tier} paused={paused} />
      <Foreground type={profile.foreground} tier={tier} />
    </>
  );

  // ================================================================== ACCUEIL
  if (view === 'home') {
    const theme = THEME_PRESETS[profile.theme] || THEME_PRESETS.ocean;
    const perMin = Math.round((60 / plan.cycle) * 10) / 10;
    return (
      <div className="relative h-dvh overflow-y-auto font-sans">
        <div className="fixed inset-0">{background()}</div>
        <main className="relative z-10 flex flex-col items-center justify-center min-h-full p-6">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-3 mb-2">
              <span className="text-4xl" aria-hidden="true">{theme.icon}</span>
              <h1 className="text-3xl sm:text-4xl font-light tracking-wide text-white/90">Train your heart</h1>
            </div>
            <p className="text-white/70">{t('app.tagline')}</p>
            <p className="text-white/50 text-sm mt-1">{L(theme.name)} • {L(theme.description)}</p>
            <RenderBadge tier={tier} />
            {/* En qualité Auto, seul le réglage système « réduire les animations » mène au palier minimal. */}
            {profile.quality === 'auto' && tier === 'minimal' && (
              <div className="mt-3 text-sm text-amber-100/90">
                <p>{t('motion.reduced')}</p>
                <button onClick={() => update('quality', detectGpu().software ? 'eco' : 'high')}
                  className="mt-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full text-white/90">{t('motion.animate')}</button>
              </div>
            )}
          </div>

          <div className="bg-black/30 backdrop-blur-xl rounded-3xl p-6 mb-8 w-full max-w-md border border-white/10">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-lg font-medium text-white/90">{profile.name || t('home.defaultProfile')}</h2>
                <p className="text-sm text-white/60">{profile.inhale}s/{profile.exhale}s • {formatTime(plan.length)}</p>
              </div>
              <span className="text-3xl" aria-hidden="true">{theme.icon}</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[{ v: perMin.toLocaleString(lang), l: t('home.perMin') }, { v: plan.cycles, l: t('home.cycles') }, { v: plan.cycle + 's', l: t('home.perCycle') }].map((s) => (
                <div key={s.l} className="text-center p-3 bg-white/5 rounded-xl"><div className="text-xl font-light text-white">{s.v}</div><div className="text-xs text-white/50">{s.l}</div></div>
              ))}
            </div>
          </div>

          <button onClick={startSession} className="group relative w-24 h-24 mb-8" aria-label={t('home.start')}>
            <div className="absolute inset-0 rounded-full bg-linear-to-br from-indigo-500 to-purple-600 opacity-80 group-hover:opacity-100 transition-opacity" />
            <div className="absolute inset-0 rounded-full bg-linear-to-br from-indigo-500 to-purple-600 blur-xl opacity-40 group-hover:opacity-60 transition-opacity" />
            <div className="relative flex items-center justify-center h-full"><Play size={40} className="text-white ml-1" fill="white" aria-hidden="true" /></div>
          </button>

          <div className="flex gap-4">
            <button onClick={() => setView('settings')} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full text-white/80"><SettingsIcon size={18} aria-hidden="true" /> {t('nav.settings')}</button>
            <button onClick={() => setView('profiles')} className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full text-white/80"><Heart size={18} aria-hidden="true" /> {t('nav.profiles')}</button>
          </div>
          {install.mode && (
            <button onClick={install.mode === 'prompt' ? install.prompt : () => setInstallHelp(install.mode)}
              className="flex items-center gap-2 mt-4 px-5 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full text-sm text-white/80">
              <Download size={16} aria-hidden="true" /> {t('install.button')}
            </button>
          )}
          {installHelp && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/50 backdrop-blur-xs" onClick={() => setInstallHelp(null)}>
              <div className="bg-slate-900/90 border border-white/10 rounded-3xl p-6 max-w-sm w-full" role="dialog" aria-label={t('install.title')} onClick={(e) => e.stopPropagation()}>
                <h2 className="text-xl font-light text-white mb-4">{t('install.title')}</h2>
                <ol className="space-y-3 text-white/80 text-sm list-decimal list-inside">
                  <li>{t(`install.${installHelp}1`)} {installHelp === 'ios'
                    ? <Share size={16} className="inline align-text-bottom text-sky-300" aria-hidden="true" />
                    : <EllipsisVertical size={16} className="inline align-text-bottom text-sky-300" aria-hidden="true" />}</li>
                  <li>{t(`install.${installHelp}2`)}</li>
                  <li>{t(`install.${installHelp}3`)}</li>
                </ol>
                <p className="text-white/50 text-sm mt-4">{t('install.result')}</p>
                <button onClick={() => setInstallHelp(null)} className="mt-5 w-full py-3 bg-indigo-500 text-white rounded-xl">{t('common.ok')}</button>
              </div>
            </div>
          )}
          {fullscreenButton('fixed top-4 right-4 p-3 bg-black/30 backdrop-blur-sm rounded-full text-white/60 hover:text-white hover:bg-black/50 transition-colors z-50')}
          <button onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')} aria-label={t('lang.switch')} title={t('lang.switch')}
            className="fixed top-4 left-4 px-3 py-2.5 bg-black/30 backdrop-blur-sm rounded-full text-sm text-white/70 hover:text-white hover:bg-black/50 z-50">
            {lang === 'fr' ? 'EN' : 'FR'}
          </button>
        </main>
      </div>
    );
  }

  // ================================================================== SÉANCE
  if (view === 'session') {
    const paused = sessionState === 'paused';
    const complete = sessionState === 'complete';
    const fade = controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none';
    return (
      <div className="relative h-dvh overflow-hidden font-sans" style={{ cursor: controlsVisible ? 'auto' : 'none' }}>
        {background(paused)}
        <Orb getFrame={getFrame} cycleDuration={plan.cycle} orbStyle={profile.orbStyle} orbSize={profile.orbSize || 1} orbColor={profile.orbColor}
          showOrb={profile.showOrb !== false} showTrace={profile.showTrace} tier={tier} />
        <div className="fixed right-0 top-0 bottom-0 w-8 z-40" onPointerEnter={showControls} aria-hidden="true" />
        <SessionSidebar profile={profile} update={update} onVolume={update} visible={controlsVisible && !complete} />

        <div className="relative z-10 flex flex-col h-full">
          <div className={`flex justify-between items-center p-4 sm:p-6 transition-opacity duration-500 ${fade}`}>
            <button onClick={stopSession} className="p-3 bg-black/30 backdrop-blur-sm rounded-full text-white/80 hover:text-white" aria-label={t('session.quit')}><ChevronLeft size={24} /></button>
            {profile.showTimer && !complete && (
              <div className="bg-black/30 backdrop-blur-sm rounded-2xl px-6 py-2" aria-label={t('session.remaining')}>
                <div className="text-3xl font-light text-white tabular-nums">{formatTime(hud.remaining)}</div>
              </div>
            )}
            <div className="w-12" />
          </div>

          <div className="flex-1 flex items-center justify-center pointer-events-none">
            {hud.countdown > 0 && !paused && (
              <div className="text-center" aria-live="assertive">
                <div className="text-8xl font-extralight text-white/90 tabular-nums drop-shadow-lg">{hud.countdown}</div>
                <div className="text-white/70 mt-2">{t('session.settle')}</div>
              </div>
            )}
            {paused && <div className="text-2xl font-light text-white/80 bg-black/30 backdrop-blur-sm rounded-2xl px-6 py-3">{t('session.paused')}</div>}
          </div>

          {complete && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-black/30 backdrop-blur-xs">
              <div className="bg-slate-900/80 border border-white/10 rounded-3xl p-8 text-center max-w-sm w-full" role="dialog" aria-label={t('session.done')}>
                <div className="text-4xl mb-3" aria-hidden="true">🙏</div>
                <h2 className="text-2xl font-light text-white mb-1">{t('session.done')}</h2>
                <p className="text-white/60 mb-6">{t('session.cycles', { n: plan.cycles })} · {formatTime(plan.length)}</p>
                <div className="flex gap-3">
                  <button onClick={startSession} className="flex-1 py-3 bg-indigo-500 text-white rounded-xl flex items-center justify-center gap-2"><RotateCcw size={18} aria-hidden="true" /> {t('session.restart')}</button>
                  <button onClick={stopSession} className="flex-1 py-3 bg-white/10 text-white rounded-xl flex items-center justify-center gap-2"><Home size={18} aria-hidden="true" /> {t('session.home')}</button>
                </div>
              </div>
            </div>
          )}

          {profile.showInstructions && !complete && hud.countdown === 0 && (
            <div className="text-center mb-8" aria-live="polite">
              <div className="inline-block bg-black/30 backdrop-blur-sm rounded-2xl px-8 py-4">
                <p className="text-3xl font-light text-white">{t(`phase.${hud.phase}`)}</p>
                <p className="text-sm text-white/60 mt-2">{t('session.cycleOf', { i: Math.min(hud.cycle + 1, plan.cycles), n: plan.cycles })}</p>
              </div>
            </div>
          )}
          {profile.showProgressBar && (
            <div className={`px-6 mb-4 transition-opacity duration-500 ${fade}`}>
              <div className="h-1 bg-white/10 rounded-full overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(100 - (hud.remaining / plan.length) * 100)}>
                <div className="h-full bg-linear-to-r from-indigo-500 to-purple-500 rounded-full" style={{ width: `${100 - (hud.remaining / plan.length) * 100}%` }} />
              </div>
            </div>
          )}
          {!complete && (
            <div className={`flex justify-center gap-4 pb-8 transition-opacity duration-500 ${fade}`}>
              {fullscreenButton('p-4 bg-white/10 backdrop-blur-sm hover:bg-white/20 rounded-full text-white', 24)}
              <button onClick={togglePause} className="p-5 bg-white/10 backdrop-blur-sm hover:bg-white/20 rounded-full text-white" aria-label={t(paused ? 'session.resume' : 'session.pause')}>
                {paused ? <Play size={32} /> : <Pause size={32} />}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ================================================================== PARAMÈTRES
  if (view === 'settings') {
    const footer = naming !== null ? (
      <div className="flex gap-2">
        <input type="text" value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveAs()} autoFocus
          aria-label={t('profile.name')} placeholder={t('profile.name')} className="flex-1 min-w-0 px-4 py-3 bg-slate-700 border border-slate-600 rounded-xl text-white" />
        <button onClick={() => setNaming(null)} className="px-4 py-3 bg-slate-700 text-white rounded-xl">{t('common.cancel')}</button>
        <button onClick={saveAs} className="px-4 py-3 bg-indigo-500 text-white rounded-xl">{t('common.ok')}</button>
      </div>
    ) : (
      <div className="flex gap-2">
        {savedMatch && (
          <button onClick={updateSaved} className="flex-1 py-3 bg-indigo-500 text-white rounded-xl flex items-center justify-center gap-2 min-w-0">
            <Save size={18} aria-hidden="true" /><span className="truncate">{t('profile.update', { name: savedMatch.name })}</span>
          </button>
        )}
        <button onClick={() => setNaming(savedMatch ? t('profile.copy', { name: profile.name }) : (profile.name || t('home.defaultProfile')))}
          className={`${savedMatch ? 'px-4 bg-white/10' : 'flex-1 bg-indigo-500'} py-3 text-white rounded-xl flex items-center justify-center gap-2`}>
          <Save size={18} aria-hidden="true" /> {t(savedMatch ? 'profile.new' : 'profile.save')}
        </button>
      </div>
    );
    return (
      <Settings profile={profile} update={update} setProfile={setProfile} media={media} uploadMedia={uploadMedia} tier={tier} audio={audio}
        onBack={() => { setNaming(null); setView('home'); }} onStart={startSession} footer={footer}
        fullscreenButton={fullscreenButton('p-2 text-white/60 hover:text-white')} />
    );
  }

  // ================================================================== PROFILS
  return (
    <div className="flex flex-col h-dvh bg-slate-900 font-sans">
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <button onClick={() => setView('home')} className="p-2 text-white/70" aria-label={t('nav.back')}><ChevronLeft size={24} /></button>
        <h1 className="text-lg font-medium text-white/90">{t('profiles.title')}</h1>
        {fullscreenButton('p-2 text-white/60 hover:text-white') || <div className="w-10" />}
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {savedProfiles.length === 0 ? (
          <div className="text-center py-12"><Heart size={48} className="mx-auto text-slate-600 mb-4" aria-hidden="true" /><p className="text-slate-400">{t('profiles.empty')}</p><p className="text-slate-500 text-sm mt-1">{t('profiles.emptyHint')}</p></div>
        ) : (
          <ul className="space-y-3">
            {savedProfiles.map((p) => (
              <li key={p.id} className={`p-4 rounded-xl flex justify-between items-center gap-3 ${p.id === profile.id ? 'bg-indigo-500/15 border border-indigo-400/40' : 'bg-white/5'}`}>
                <button onClick={() => loadProfile(p)} className="text-left flex-1 min-w-0">
                  <div className="text-white font-medium truncate">{p.name}</div>
                  <div className="text-sm text-white/60">{p.inhale}s/{p.exhale}s • {p.duration} min</div>
                </button>
                {confirmDelete === p.id ? (
                  <div className="flex gap-2">
                    <button onClick={() => setConfirmDelete(null)} className="px-3 py-2 bg-white/10 rounded-lg text-white/80 text-sm">{t('common.cancel')}</button>
                    <button onClick={() => { setSavedProfiles((list) => list.filter((x) => x.id !== p.id)); setConfirmDelete(null); }} className="px-3 py-2 bg-red-500 rounded-lg text-white text-sm">{t('common.delete')}</button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button onClick={() => loadProfile(p)} className="p-2.5 bg-indigo-500/20 rounded-lg text-indigo-300" aria-label={t('profiles.load', { name: p.name })}><Check size={18} /></button>
                    <button onClick={() => setConfirmDelete(p.id)} className="p-2.5 bg-red-500/20 rounded-lg text-red-300" aria-label={t('profiles.delete', { name: p.name })}><Trash2 size={18} /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
