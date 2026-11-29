import React, { useRef } from 'react';
import { Volume2, VolumeX, Music, Bell, Gauge, Circle, Palette, Disc, Clock, Type, BarChart3 } from 'lucide-react';
import { useI18n } from '../i18n';

const ORB_COLORS = ['#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#ffffff'];
const COLOR_NAMES = ['violet', 'blue', 'cyan', 'green', 'orange', 'red', 'pink', 'white'];

// Curseur vertical : événements pointer (souris, doigt, stylet), capture du pointeur,
// touch-action: none → le glisser ne fait pas défiler la page. Clavier : flèches.
export const VerticalSlider = ({ value, min, max, onChange, label, color = 'bg-indigo-500', height = 60 }) => {
  const trackRef = useRef(null);
  const percent = ((value - min) / (max - min)) * 100;
  const fromPointer = (e) => {
    const rect = trackRef.current.getBoundingClientRect();
    const pct = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onChange(min + pct * (max - min));
  };
  const onKeyDown = (e) => {
    const step = (max - min) / 20;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { onChange(Math.min(max, value + step)); e.preventDefault(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { onChange(Math.max(min, value - step)); e.preventDefault(); }
  };
  return (
    // zone de saisie élargie (px-3) autour d'une piste fine
    <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={Math.round(value)}
      className="px-3 py-1 cursor-pointer touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e); }}
      onKeyDown={onKeyDown}>
      <div ref={trackRef} className="relative w-2 rounded-full bg-white/20" style={{ height }}>
        <div className={`absolute bottom-0 left-0 right-0 rounded-full ${color}`} style={{ height: `${percent}%` }} />
        <div className="absolute left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-lg" style={{ bottom: `calc(${percent}% - 7px)` }} />
      </div>
    </div>
  );
};

// Bouton icône : 44 px de cible au doigt (pointer: coarse), compact à la souris.
const IconToggle = ({ on, onClick, label, children, danger = false }) => (
  <button onClick={onClick} aria-label={label} aria-pressed={on} title={label}
    className={`flex items-center justify-center rounded-lg w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11 ${danger ? (on ? 'text-red-400' : 'text-white/60') : (on ? 'text-white bg-white/10' : 'text-white/30')}`}>
    {children}
  </button>
);

export const SessionSidebar = ({ profile, update, onVolume, visible }) => {
  const { t } = useI18n();
  const supportsColor = ['classic', 'crystal'].includes(profile.orbStyle);
  const showOrb = profile.showOrb !== false;
  return (
    <div className={`fixed right-0 top-1/2 -translate-y-1/2 bg-black/80 backdrop-blur-xl z-50 flex flex-col items-center py-3 px-2 rounded-l-2xl max-h-[100dvh] overflow-y-auto transition-all duration-500 ${visible ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0 pointer-events-none'}`}
      aria-hidden={!visible}>
      <button onClick={() => update('masterMuted', !profile.masterMuted)} aria-label={t(profile.masterMuted ? 'sidebar.unmute' : 'sidebar.mute')} aria-pressed={profile.masterMuted}
        className={`p-2 pointer-coarse:p-3 rounded-xl mb-2 ${profile.masterMuted ? 'bg-red-500/30 text-red-400' : 'bg-white/20 text-white'}`}>
        {profile.masterMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      </button>
      <div className="w-8 h-px bg-white/20 mb-2" />

      <div className="flex gap-1 mb-2">
        <div className="flex flex-col items-center gap-1">
          <IconToggle danger on={profile.ambientMuted} onClick={() => update('ambientMuted', !profile.ambientMuted)} label={t(profile.ambientMuted ? 'sidebar.ambientOn' : 'sidebar.ambientOff')}><Music size={14} /></IconToggle>
          <VerticalSlider label={t('volume.ambient')} value={profile.ambientVolume * 100} min={0} max={100} onChange={(v) => onVolume('ambientVolume', v / 100)} height={56} />
        </div>
        <div className="flex flex-col items-center gap-1">
          <IconToggle danger on={profile.transitionMuted} onClick={() => update('transitionMuted', !profile.transitionMuted)} label={t(profile.transitionMuted ? 'sidebar.cuesOn' : 'sidebar.cuesOff')}><Bell size={14} /></IconToggle>
          <VerticalSlider label={t('volume.cues')} value={profile.transitionVolume * 100} min={0} max={100} onChange={(v) => onVolume('transitionVolume', v / 100)} height={56} />
        </div>
      </div>
      <div className="w-8 h-px bg-white/20 mb-2" />

      <div className="flex gap-1 mb-2">
        <div className="flex flex-col items-center gap-1">
          <Gauge size={14} className="text-purple-400" aria-hidden="true" />
          <VerticalSlider label={t('sidebar.bgSpeed')} value={profile.animationSpeed * 100} min={20} max={200} onChange={(v) => update('animationSpeed', v / 100)} color="bg-purple-500" height={48} />
          <span className="text-[10px] text-white/50">{Math.round(profile.animationSpeed * 100)}%</span>
        </div>
        {showOrb && (
          <div className="flex flex-col items-center gap-1">
            <Circle size={14} className="text-cyan-400" aria-hidden="true" />
            <VerticalSlider label={t('sidebar.orbSize')} value={profile.orbSize * 100} min={50} max={200} onChange={(v) => update('orbSize', v / 100)} color="bg-cyan-500" height={48} />
            <span className="text-[10px] text-white/50">{Math.round(profile.orbSize * 100)}%</span>
          </div>
        )}
      </div>

      {supportsColor && showOrb && (
        <>
          <div className="w-8 h-px bg-white/20 mb-2" />
          <Palette size={14} className="text-pink-400 mb-1" aria-hidden="true" />
          <div className="grid grid-cols-4 pointer-coarse:grid-cols-2 gap-1 mb-2" role="radiogroup" aria-label={t('sidebar.orbColor')}>
            {ORB_COLORS.map((c, i) => (
              <button key={c} onClick={() => update('orbColor', c)} role="radio" aria-checked={profile.orbColor === c} aria-label={t(`color.${COLOR_NAMES[i]}`)}
                className="w-6 h-6 pointer-coarse:w-11 pointer-coarse:h-11 flex items-center justify-center">
                <span className={`block w-4 h-4 pointer-coarse:w-6 pointer-coarse:h-6 rounded-full border-2 ${profile.orbColor === c ? 'border-white scale-125' : 'border-transparent'}`} style={{ backgroundColor: c }} />
              </button>
            ))}
          </div>
        </>
      )}
      <div className="w-8 h-px bg-white/20 mb-2" />

      <div className="flex flex-col gap-1">
        <IconToggle on={showOrb} onClick={() => update('showOrb', !showOrb)} label={t('sidebar.showOrb')}><Circle size={14} /></IconToggle>
        <IconToggle on={profile.showTrace} onClick={() => update('showTrace', !profile.showTrace)} label={t('sidebar.showTrace')}><Disc size={14} /></IconToggle>
        <IconToggle on={profile.showTimer} onClick={() => update('showTimer', !profile.showTimer)} label={t('sidebar.showTimer')}><Clock size={14} /></IconToggle>
        <IconToggle on={profile.showInstructions} onClick={() => update('showInstructions', !profile.showInstructions)} label={t('sidebar.showInstructions')}><Type size={14} /></IconToggle>
        <IconToggle on={profile.showProgressBar} onClick={() => update('showProgressBar', !profile.showProgressBar)} label={t('sidebar.showProgress')}><BarChart3 size={14} /></IconToggle>
      </div>
    </div>
  );
};
