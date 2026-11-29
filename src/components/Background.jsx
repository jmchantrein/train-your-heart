import React, { useEffect, useRef } from 'react';
import { BACKGROUNDS, VERTEX_SHADER } from '../shaders';
import { useI18n } from '../i18n';
import { getWebGL, createProgram, useContextRestore, createAdaptiveScaler, initialScale, TIERS } from '../gpu';

// Instant figé utilisé pour les rendus fixes (mode minimal) : un moment où les fonds sont jolis.
const STILL_TIME = 20;

// Fond shader : résolution adaptative, images/s plafonnées, rendu unique si figé ou statique.
const ShaderBackground = ({ type, animationSpeed, tier, paused }) => {
  const canvasRef = useRef(null);
  const glEpoch = useContextRestore(canvasRef);
  const speedRef = useRef(animationSpeed);
  const pausedRef = useRef(paused);
  speedRef.current = animationSpeed;
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    const bg = BACKGROUNDS[type] || BACKGROUNDS.ocean;
    const gl = canvas && getWebGL(canvas);
    if (!gl) return;
    const prog = createProgram(gl, VERTEX_SHADER, bg.frag);
    if (!prog) return;
    const { uniforms: u } = prog;
    const cfg = TIERS[tier];
    const still = cfg.still || !bg.animated;
    const box = () => canvas.getBoundingClientRect();
    const scaler = cfg.adaptive && !still ? createAdaptiveScaler(tier, initialScale(tier, box().width, box().height)) : null;
    let scale = scaler ? scaler.scale : initialScale(tier, box().width, box().height);
    let raf = 0, last = 0, time = STILL_TIME, prev = 0;

    const resize = () => {
      const { width, height } = box();
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const draw = () => {
      gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
      gl.uniform1f(u.u_time, time);
      gl.uniform1f(u.u_speed, speedRef.current);
      if (u.u_scale) gl.uniform1f(u.u_scale, scale);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    resize();

    if (still) {
      draw();
      const onResize = () => { resize(); draw(); };
      const ro = new ResizeObserver(onResize);
      ro.observe(canvas);
      return () => { ro.disconnect(); prog.dispose(); };
    }

    const interval = 1000 / cfg.fps;
    let drawnPaused = false;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      // En pause : une dernière image, puis plus aucun rendu.
      if (pausedRef.current) { if (drawnPaused) { prev = 0; return; } drawnPaused = true; } else drawnPaused = false;
      if (now - last < interval - 2) return;
      // Le temps du shader n'avance que pendant l'affichage (pas de saut après une pause ou un onglet masqué).
      if (prev && !pausedRef.current) time += Math.min(now - prev, 100) / 1000;
      prev = now;
      last = now;
      const next = scaler?.frame(now);
      if (next) { scale = next; resize(); }
      draw();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    raf = requestAnimationFrame(frame);
    const onVisible = () => { prev = 0; scaler?.reset(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      prog.dispose();
    };
  }, [type, tier, glEpoch]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" aria-hidden="true" />;
};

const CustomImageBackground = ({ imageUrl }) => (
  <div className="absolute inset-0 bg-black">
    <img src={imageUrl} alt="" className="w-full h-full object-cover" style={{ filter: 'brightness(0.7)' }}
      onError={(e) => { e.target.style.display = 'none'; }} />
  </div>
);

// Analyse d'URL vidéo : YouTube, Vimeo, ou fichier direct (y compris blob: local).
const parseVideo = (url) => {
  if (/youtube\.com|youtu\.be/.test(url)) {
    const m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/);
    return m && m[2].length === 11 ? { kind: 'youtube', id: m[2] } : null;
  }
  if (url.includes('vimeo.com')) {
    const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m ? { kind: 'vimeo', id: m[1] } : null;
  }
  return { kind: 'direct', src: url };
};

// Iframe 16:9 dimensionnée pour couvrir l'écran, sans plus (au lieu de 300 % de la taille de l'écran).
const COVER_16_9 = { width: 'max(100vw, 177.78vh)', height: 'max(100vh, 56.25vw)' };

const CustomVideoBackground = ({ videoUrl }) => {
  const { t } = useI18n();
  const v = parseVideo(videoUrl);
  if (!v) return <div className="absolute inset-0 bg-slate-900" />;
  const frame = (src, allow) => (
    <iframe title={t('custom.video')} src={src} allow={allow} frameBorder="0" tabIndex={-1}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
      style={{ ...COVER_16_9, filter: 'brightness(0.6)' }} />
  );
  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {v.kind === 'youtube' && (
        <>
          <img src={`https://img.youtube.com/vi/${v.id}/hqdefault.jpg`} alt="" className="absolute inset-0 w-full h-full object-cover"
            style={{ filter: 'brightness(0.5)' }} onError={(e) => { e.target.style.display = 'none'; }} />
          {frame(`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&loop=1&playlist=${v.id}&controls=0&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&playsinline=1`,
            'autoplay; encrypted-media')}
        </>
      )}
      {v.kind === 'vimeo' && frame(`https://player.vimeo.com/video/${v.id}?autoplay=1&loop=1&muted=1&background=1&quality=auto`, 'autoplay')}
      {v.kind === 'direct' && (
        <video src={v.src} autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover"
          style={{ filter: 'brightness(0.7)' }} onError={(e) => console.error('Vidéo de fond :', e)} />
      )}
    </div>
  );
};

// Fond : média personnel, dégradé CSS (sans WebGL), ou shader.
export const Background = ({ type, animationSpeed = 1, customImageUrl = '', customVideoUrl = '', tier, paused = false }) => {
  if (type === 'custom-image' && customImageUrl) return <CustomImageBackground imageUrl={customImageUrl} />;
  if (type === 'custom-video' && customVideoUrl) return <CustomVideoBackground videoUrl={customVideoUrl} />;
  const bg = BACKGROUNDS[type] || BACKGROUNDS.ocean;
  if (tier === 'none') return <div className="absolute inset-0" style={{ background: bg.fallback }} aria-hidden="true" />;
  return <ShaderBackground type={type} animationSpeed={animationSpeed} tier={tier} paused={paused} />;
};

// ------------------------------------------------------------------ premier plan (particules)
export const Foreground = ({ type, tier }) => {
  const canvasRef = useRef(null);
  const enabled = type !== 'none' && !TIERS[tier]?.still;

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, TIERS[tier].dprCap);
    const fps = TIERS[tier].fps || 30;
    let w = 0, h = 0, raf = 0, last = 0;
    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const rand = Math.random;
    const particles = Array.from({ length: type === 'snow-particles' ? 80 : 60 }, () => (type === 'snow-particles'
      ? { x: rand() * w, y: rand() * h, size: 1 + rand() * 3, vy: 0.2 + rand() * 0.3, vx: rand() * 0.1 - 0.05, a: 0.3 + rand() * 0.4 }
      : { x: rand() * w, y: rand() * h, size: 1 + rand() * 2, vx: (rand() - 0.5) * 0.05, vy: (rand() - 0.5) * 0.05, tw: rand() * Math.PI * 2, hue: 200 + rand() * 100 }));

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / fps - 2) return;
      const step = last ? Math.min(now - last, 100) / 33 : 1; // vitesses calibrées pour 30 i/s
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx * step; p.y += p.vy * step;
        if (p.y > h + 20) { p.y = -20; p.x = rand() * w; }
        if (p.y < -20) p.y = h + 20;
        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (type === 'snow-particles') ctx.fillStyle = `rgba(255,255,255,${p.a})`;
        else { p.tw += 0.03 * step; ctx.fillStyle = `hsla(${p.hue},60%,70%,${0.3 + Math.sin(p.tw) * 0.3})`; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [type, tier, enabled]);

  if (!enabled) return null;
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />;
};
