import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Play, Palette, Image, Clapperboard, Upload, Music, Gauge, Save, Plus, Minus, Sparkles, Wind, Volume2, Eye, Cpu } from 'lucide-react';
import { THEME_PRESETS, ORB_STYLES, TRANSITION_SOUNDS, AMBIENT_SOUNDS, RHYTHM_PRESETS, FOREGROUND_OPTIONS, QUALITY_OPTIONS } from '../config';
import { Background, Foreground } from './Background';
import { drawOrb2D } from '../orb2d';
import { isLocalMedia } from '../mediaStore';
import { cycleDuration } from '../breath';
import { detectGpu } from '../gpu';
import { useI18n } from '../i18n';

const Toggle = ({ on, onClick, label }) => (
  <button onClick={onClick} role="switch" aria-checked={on} aria-label={label}
    className={`w-12 h-7 rounded-full shrink-0 ${on ? 'bg-indigo-500' : 'bg-white/20'}`}>
    <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition ${on ? 'translate-x-6' : 'translate-x-1'}`} />
  </button>
);

const Choice = ({ selected, onClick, className = '', children, ...rest }) => (
  <button onClick={onClick} aria-pressed={selected} {...rest}
    className={`rounded-xl text-left ${selected ? 'bg-indigo-500/30 border border-indigo-400' : 'bg-white/5 border border-transparent hover:bg-white/10'} ${className}`}>
    {children}
  </button>
);

// Aperçu du fond, figé dès qu'on fait défiler les réglages (économise le GPU).
const LivePreview = ({ profile, media, tier }) => {
  const { t } = useI18n();
  const [isScrolled, setIsScrolled] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const scroller = ref.current?.closest('[data-scroll]');
    if (!scroller) return;
    const onScroll = () => setIsScrolled(scroller.scrollTop > 20);
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div ref={ref} className="sticky top-0 z-20 bg-slate-900 pb-3 -mx-4 px-4 pt-1">
      <div className="relative w-full rounded-xl overflow-hidden border border-white/20 bg-black" style={{ height: 160 }}>
        <Background type={profile.background} animationSpeed={profile.animationSpeed} customImageUrl={media.image} customVideoUrl={media.video} tier={tier} paused={isScrolled} />
        {!isScrolled && <Foreground type={profile.foreground} tier={tier} />}
        <span className="absolute bottom-2 left-2 text-xs text-white/60 bg-black/40 px-2 py-1 rounded-sm">{t(`tier.${tier}`)}{isScrolled ? ` · ${t('preview.still')}` : ''}</span>
      </div>
    </div>
  );
};

const OrbMiniPreview = ({ orbStyle, color }) => {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const k = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvas.height = 48 * k;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 48, 48);
    drawOrb2D(ctx, orbStyle, color);
  }, [orbStyle, color]);
  return <canvas ref={ref} className="rounded-lg" style={{ width: 48, height: 48 }} aria-hidden="true" />;
};

const FilePicker = ({ label, loaded, accept, onPick, onClear }) => {
  const { t } = useI18n();
  return (
  <div className="flex gap-2">
    <label className="flex-1 px-3 py-2.5 bg-white/10 text-white/70 text-xs rounded-lg text-center cursor-pointer hover:bg-white/20 flex items-center justify-center gap-1 focus-within:ring-2 focus-within:ring-indigo-400">
      <Upload size={12} aria-hidden="true" /> {t(loaded ? 'file.loaded' : 'file.choose')}
      <input type="file" accept={accept} className="sr-only" onChange={onPick} aria-label={label} />
    </label>
    {loaded && <button onClick={onClear} aria-label={t('file.remove', { label })} className="px-3 py-2.5 bg-red-500/20 text-red-400 text-xs rounded-lg">✕</button>}
  </div>
  );
};

const TABS = [
  { id: 'themes', icon: Sparkles },
  { id: 'rhythm', icon: Wind },
  { id: 'sound', icon: Volume2 },
  { id: 'visual', icon: Eye },
];

export const Settings = ({ profile, update, setProfile, media, uploadMedia, tier, audio, onBack, onStart, footer, fullscreenButton }) => {
  const { t, L, lang } = useI18n();
  const [tab, setTab] = useState('themes');
  const [previewing, setPreviewing] = useState(null);
  const stopPreview = () => { audio.stopAmbient(0.5); setPreviewing(null); };
  useEffect(() => () => audio.stopAmbient(0.3), [audio]);

  const applyTheme = (key) => {
    const th = THEME_PRESETS[key];
    setProfile((prev) => ({ ...prev, theme: key, background: th.background, foreground: th.foreground, transitionSound: th.transitionSound, ambientSound: th.ambientSound }));
  };
  const previewTransition = (key) => { audio.init(); audio.playSynth(key, audio.ctx.currentTime, true); };
  const previewAmbient = (key) => { audio.init(); audio.startAmbient({ key }, 0.5); setPreviewing(key); };
  const startWithBackground = (theme, background) => { setProfile((prev) => ({ ...prev, theme, background })); onStart(); };

  const cycle = cycleDuration(profile);
  const perMin = Math.round((60 / cycle) * 10) / 10;
  const gpu = detectGpu();
  const selectedAmbient = AMBIENT_SOUNDS[profile.ambientSound];

  return (
    <div className="flex flex-col h-dvh bg-slate-900 font-sans">
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <button onClick={() => { stopPreview(); onBack(); }} className="p-2 text-white/70" aria-label={t('nav.back')}><ChevronLeft size={24} /></button>
        <h1 className="text-lg font-medium text-white/90">{t('settings.title')}</h1>
        {fullscreenButton || <div className="w-10" />}
      </div>

      <div className="flex border-b border-white/10 overflow-x-auto" role="tablist">
        {TABS.map((tb) => (
          <button key={tb.id} role="tab" aria-selected={tab === tb.id} onClick={() => setTab(tb.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm whitespace-nowrap ${tab === tb.id ? 'text-indigo-400 border-b-2 border-indigo-400' : 'text-slate-400'}`}>
            <tb.icon size={16} aria-hidden="true" />{t(`tab.${tb.id}`)}
          </button>
        ))}
      </div>

      <div className="flex-1 p-4 pb-8 overflow-y-auto" data-scroll role="tabpanel">
        {tab === 'themes' && (
          <div className="space-y-4">
            <LivePreview profile={profile} media={media} tier={tier} />
            <button onClick={() => { stopPreview(); onStart(); }}
              className="w-full py-4 bg-linear-to-r from-indigo-500 to-purple-500 text-white font-medium rounded-xl flex items-center justify-center gap-2 hover:from-indigo-600 hover:to-purple-600 transition-all">
              <Play size={20} aria-hidden="true" /> {t('themes.startWith')}
            </button>
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(THEME_PRESETS).filter(([, th]) => !th.isCustom).map(([key, th]) => (
                <Choice key={key} selected={profile.theme === key} onClick={() => applyTheme(key)} className="p-4">
                  <span className="text-2xl mb-2 block" aria-hidden="true">{th.icon}</span>
                  <div className="text-sm font-medium text-white">{L(th.name)}</div>
                  <div className="text-xs text-white/50">{L(th.description)}</div>
                </Choice>
              ))}
            </div>

            <div className="border-t border-white/10 pt-4 mt-4">
              <h3 className="text-sm text-white/60 mb-3 flex items-center gap-2"><Palette size={14} aria-hidden="true" /> {t('custom.title')}</h3>
              <div className="p-4 bg-white/5 rounded-xl mb-3">
                <div className="flex items-center gap-2 mb-2"><Image size={16} className="text-cyan-400" aria-hidden="true" /><span className="text-sm text-white">{t('custom.image')}</span></div>
                <input type="url" aria-label={t('custom.imageUrl')}
                  placeholder={t(isLocalMedia(profile.customImageUrl) ? 'custom.localSaved' : 'custom.imagePlaceholder')}
                  value={isLocalMedia(profile.customImageUrl) ? '' : (profile.customImageUrl || '')}
                  onChange={(e) => update('customImageUrl', e.target.value)}
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-hidden focus:border-cyan-400" />
                <div className="flex gap-2 mt-2">
                  <label className="flex-1 px-3 py-2.5 bg-cyan-500/20 text-cyan-400 text-xs rounded-lg text-center cursor-pointer hover:bg-cyan-500/30 flex items-center justify-center gap-1 focus-within:ring-2 focus-within:ring-cyan-400">
                    <Upload size={12} aria-hidden="true" /> {t('custom.browse')}
                    <input type="file" accept="image/*" className="sr-only" onChange={uploadMedia('customImageUrl')} aria-label={t('custom.chooseImage')} />
                  </label>
                  <button onClick={() => profile.customImageUrl && startWithBackground('custom_image', 'custom-image')} disabled={!profile.customImageUrl}
                    className={`flex-1 px-3 py-2.5 text-xs rounded-lg ${profile.customImageUrl ? 'bg-cyan-500 text-white' : 'bg-white/10 text-white/30'}`}>{t('custom.launch')}</button>
                </div>
                {profile.background === 'custom-image' && profile.customImageUrl && <p className="text-xs text-cyan-400 mt-2">{t('custom.imageActive')}</p>}
              </div>

              <div className="p-4 bg-white/5 rounded-xl">
                <div className="flex items-center gap-2 mb-3"><Clapperboard size={16} className="text-red-400" aria-hidden="true" /><span className="text-sm text-white">{t('custom.video')}</span></div>
                <input type="url" aria-label={t('custom.videoUrl')}
                  placeholder={t(isLocalMedia(profile.customVideoUrl) ? 'custom.localSaved' : 'custom.videoPlaceholder')}
                  value={isLocalMedia(profile.customVideoUrl) ? '' : (profile.customVideoUrl || '')}
                  onChange={(e) => update('customVideoUrl', e.target.value)}
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-white/30 focus:outline-hidden focus:border-red-400" />
                <div className="flex gap-2 mt-2">
                  <label className="flex-1 px-3 py-2.5 bg-purple-500/20 text-purple-400 text-xs rounded-lg text-center cursor-pointer hover:bg-purple-500/30 flex items-center justify-center gap-1 focus-within:ring-2 focus-within:ring-purple-400">
                    <Upload size={12} aria-hidden="true" /> {t('custom.localFile')}
                    <input type="file" accept="video/*" className="sr-only" onChange={uploadMedia('customVideoUrl')} aria-label={t('custom.chooseVideo')} />
                  </label>
                  <button onClick={() => profile.customVideoUrl && startWithBackground('custom_video', 'custom-video')} disabled={!profile.customVideoUrl}
                    className={`flex-1 px-3 py-2.5 text-xs rounded-lg ${profile.customVideoUrl ? 'bg-red-500 text-white' : 'bg-white/10 text-white/30'}`}>{t('custom.launch')}</button>
                </div>
                <p className="text-xs text-white/40 mt-2">{t('custom.videoHint')}</p>
                {profile.background === 'custom-video' && profile.customVideoUrl && <p className="text-xs text-red-400 mt-1">{t('custom.videoActive')}</p>}
              </div>
            </div>
          </div>
        )}

        {tab === 'rhythm' && (
          <div className="space-y-4">
            {[
              { title: t('rhythm.coherence'), filter: (r) => r.coherence },
              { title: t('rhythm.other'), filter: (r) => !r.coherence },
            ].map((group) => (
              <div key={group.title}>
                <div className="text-xs text-white/50 mb-2">{group.title}</div>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(RHYTHM_PRESETS).filter(([, r]) => group.filter(r)).map(([key, r]) => {
                    const sel = ['inhale', 'exhale', 'holdAfterInhale', 'holdAfterExhale'].every((k) => profile[k] === r[k]);
                    return (
                      <Choice key={key} selected={sel} className="p-3"
                        onClick={() => setProfile((prev) => ({ ...prev, inhale: r.inhale, exhale: r.exhale, holdAfterInhale: r.holdAfterInhale, holdAfterExhale: r.holdAfterExhale }))}>
                        <div className="text-sm text-white">{L(r.name)}</div>
                      </Choice>
                    );
                  })}
                </div>
              </div>
            ))}
            {[{ key: 'inhale', label: t('rhythm.inhale'), min: 2, max: 10 }, { key: 'holdAfterInhale', label: t('rhythm.holdIn'), min: 0, max: 10 }, { key: 'exhale', label: t('rhythm.exhale'), min: 2, max: 10 }, { key: 'holdAfterExhale', label: t('rhythm.holdOut'), min: 0, max: 10 }].map(({ key, label, min, max }) => (
              <div key={key} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                <span className="text-white/80 text-sm">{label}</span>
                <div className="flex items-center gap-3">
                  <button onClick={() => update(key, Math.max(min, profile[key] - 1))} aria-label={t('rhythm.less', { label })} className="p-2.5 bg-white/10 rounded-lg"><Minus size={14} className="text-white" /></button>
                  <span className="w-8 text-center text-white" aria-live="polite">{profile[key]}s</span>
                  <button onClick={() => update(key, Math.min(max, profile[key] + 1))} aria-label={t('rhythm.more', { label })} className="p-2.5 bg-white/10 rounded-lg"><Plus size={14} className="text-white" /></button>
                </div>
              </div>
            ))}
            <p className="text-xs text-white/50 px-1">{t('rhythm.current', { n: perMin.toLocaleString(lang) })}{Math.abs(perMin - 6) < 0.3 ? t('rhythm.isCoherence') : ''}</p>
            <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
              <span className="text-white/80 text-sm">{t('rhythm.duration')}</span>
              <div className="flex gap-1.5">{[5, 10, 15, 20].map((d) => (
                <button key={d} onClick={() => update('duration', d)} aria-pressed={profile.duration === d}
                  className={`px-2.5 py-2 rounded-lg text-sm whitespace-nowrap ${profile.duration === d ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/70'}`}>{d} min</button>
              ))}</div>
            </div>
          </div>
        )}

        {tab === 'sound' && (
          <div className="space-y-4">
            <div>
              <div className="text-sm text-white/60 mb-2">{t('sound.transition')}</div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(TRANSITION_SOUNDS).map(([key, s]) => (
                  <Choice key={key} selected={profile.transitionSound === key} className="p-3" onClick={() => { update('transitionSound', key); previewTransition(key); }}>
                    <div className="text-sm text-white">{L(s.name)}</div>
                  </Choice>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm text-white/60 mb-2">{t('sound.ambient')}</div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(AMBIENT_SOUNDS).map(([key, s]) => (
                  <Choice key={key} selected={profile.ambientSound === key} className="p-3" onClick={() => { update('ambientSound', key); previewAmbient(key); }}>
                    <span className="text-lg mr-2" aria-hidden="true">{s.icon}</span>
                    <span className="text-sm text-white">{L(s.name)}</span>
                  </Choice>
                ))}
              </div>
              {selectedAmbient?.headphones && (
                <p className="text-xs text-amber-200/80 mt-2">{t('sound.binaural')}</p>
              )}
              {previewing && <button onClick={stopPreview} className="mt-2 w-full p-3 bg-white/5 rounded-xl text-white/60 text-sm">{t('sound.stop')}</button>}
            </div>
            {[['transitionVolume', t('volume.cues')], ['ambientVolume', t('volume.ambient')]].map(([key, label]) => (
              <div key={key} className="p-3 bg-white/5 rounded-xl">
                <div className="flex justify-between mb-2"><span className="text-sm text-white/80">{label}</span><span className="text-sm text-white/50">{Math.round(profile[key] * 100)}%</span></div>
                <input type="range" min="0" max="100" value={Math.round(profile[key] * 100)} aria-label={label} onChange={(e) => update(key, e.target.value / 100)} className="w-full accent-indigo-500" />
              </div>
            ))}
            <div className="p-4 bg-linear-to-r from-purple-500/10 to-pink-500/10 rounded-xl border border-purple-500/20 space-y-3">
              <div className="flex items-center gap-2"><Music size={16} className="text-purple-400" aria-hidden="true" /><span className="text-sm text-white font-medium">{t('sound.custom')}</span></div>
              {[['customSoundTop', t('sound.top')], ['customSoundBottom', t('sound.bottom')], ['customAmbientSound', t('sound.customAmbient')]].map(([key, label]) => (
                <div key={key}>
                  <div className="text-xs text-white/60 mb-1">{label}</div>
                  <FilePicker label={label} loaded={!!profile[key]} accept="audio/*" onPick={uploadMedia(key)} onClear={() => update(key, '')} />
                </div>
              ))}
              <p className="text-xs text-white/40">{t('sound.customHint')}</p>
            </div>
          </div>
        )}

        {tab === 'visual' && (
          <div className="space-y-4">
            <LivePreview profile={profile} media={media} tier={tier} />
            <div>
              <div className="text-sm text-white/60 mb-2">{t('visual.orbStyle')}</div>
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(ORB_STYLES).map(([key, s]) => (
                  <Choice key={key} selected={profile.orbStyle === key} onClick={() => update('orbStyle', key)} className="p-3 flex flex-col items-center">
                    <OrbMiniPreview orbStyle={key} color={profile.orbColor} />
                    <span className="text-xs text-white mt-2">{L(s.name)}</span>
                  </Choice>
                ))}
              </div>
            </div>
            <div className="p-3 bg-white/5 rounded-xl">
              <div className="flex justify-between mb-2"><span className="text-sm text-white/80 flex items-center gap-2"><Gauge size={14} aria-hidden="true" /> {t('visual.speed')}</span><span className="text-sm text-white/50">{Math.round(profile.animationSpeed * 100)}%</span></div>
              <input type="range" min="20" max="200" value={Math.round(profile.animationSpeed * 100)} aria-label={t('visual.speed')} onChange={(e) => update('animationSpeed', e.target.value / 100)} className="w-full accent-purple-500" />
            </div>
            <div>
              <div className="text-sm text-white/60 mb-2">{t('visual.background')}</div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(THEME_PRESETS).map(([key, th]) => (
                  <Choice key={key} selected={profile.background === th.background} onClick={() => update('background', th.background)} className="p-3">
                    <span className="text-xl mr-2" aria-hidden="true">{th.icon}</span><span className="text-sm text-white">{L(th.name)}</span>
                  </Choice>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm text-white/60 mb-2">{t('visual.foreground')}</div>
              <div className="grid grid-cols-3 gap-2">
                {FOREGROUND_OPTIONS.map((f) => (
                  <Choice key={f.key} selected={profile.foreground === f.key} onClick={() => update('foreground', f.key)} className="p-3 text-center">
                    <span className="text-xl" aria-hidden="true">{f.icon}</span><div className="text-xs text-white mt-1">{L(f.name)}</div>
                  </Choice>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {[['showTrace', t('visual.trace')], ['showTimer', t('visual.timer')], ['showInstructions', t('visual.instructions')], ['showProgressBar', t('visual.progress')]].map(([key, label]) => (
                <div key={key} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-white/80 text-sm">{label}</span>
                  <Toggle on={!!profile[key]} onClick={() => update(key, !profile[key])} label={label} />
                </div>
              ))}
            </div>
            <div>
              <div className="text-sm text-white/60 mb-2 flex items-center gap-2"><Cpu size={14} aria-hidden="true" /> {t('visual.quality')}</div>
              <div className="grid grid-cols-2 gap-2">
                {QUALITY_OPTIONS.map((q) => (
                  <Choice key={q} selected={profile.quality === q} onClick={() => update('quality', q)} className="p-3" disabled={!gpu.webgl && q !== 'auto'}>
                    <div className="text-sm text-white">{t(`tier.${q}`)}</div>
                    <div className="text-xs text-white/50">{t(`tier.${q}.hint`)}</div>
                  </Choice>
                ))}
              </div>
              <p className="text-xs text-white/50 mt-2 px-1">
                {t('visual.inUse', { q: t(`tier.${tier}`) })}{' '}
                {!gpu.webgl ? t('visual.noWebgl') : gpu.software ? t('visual.noGpu') : t('visual.gpu', { name: gpu.renderer.replace(/^ANGLE \((.*)\)$/, '$1').split(',').slice(0, 2).join(',') })}
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-slate-900/90 border-t border-white/10">{footer}</div>
    </div>
  );
};
