import React, { useEffect, useRef } from 'react';
import { ORB_SHADERS, VERTEX_SHADER } from '../shaders';
import { getWebGL, createProgram, useContextRestore, TIERS } from '../gpu';
import { drawOrb2D, drawGlow2D } from '../orb2d';

// Géométrie partagée : orbe centré horizontalement, il monte et descend avec la respiration ;
// la trace défile vers la gauche (onde de la respiration), quelle que soit l'orientation de l'écran.
// Course verticale : plus de marge en bas, où se trouvent les boutons.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const layout = (w, h) => {
  const top = clamp(h * 0.12, 48, 100), bottom = clamp(h * 0.2, 80, 150);
  return { orbX: w / 2, centerY: (top + h - bottom) / 2, amplitude: (h - top - bottom) / 2, margin: top };
};
const HISTORY_CYCLES = 1.5; // cycles visibles dans la moitié gauche
const SAMPLE_DT = 0.05;

const rgb01 = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// getFrame() → { t, value } : temps de séance et position (-1 bas … 1 haut), lus à chaque image.
export const Orb = ({ getFrame, cycleDuration, orbStyle = 'classic', orbSize = 0.5, orbColor = '#8b5cf6', showOrb = true, showTrace = true, tier }) => {
  const orbRef = useRef(null);
  const traceRef = useRef(null);
  const glEpoch = useContextRestore(orbRef);
  const props = useRef({});
  props.current = { getFrame, cycleDuration, orbColor, showOrb, showTrace };

  useEffect(() => {
    const cfg = TIERS[tier];
    const orbCanvas = orbRef.current;
    const traceCanvas = traceRef.current;
    const traceCtx = traceCanvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const r = 32 * orbSize;          // rayon de l'orbe, px CSS
    const S = 16 * r;                // côté du canvas de l'orbe : la lueur s'étend jusqu'à ~8 rayons
    const k = Math.min(dpr, cfg.dprCap, 1024 / S); // résolution de l'orbe, plafonnée
    const kt = Math.min(dpr, cfg.dprCap);           // résolution de la trace
    orbCanvas.width = orbCanvas.height = Math.round(S * k);
    Object.assign(orbCanvas.style, { width: `${S}px`, height: `${S}px` });

    // --- rendu de l'orbe : shader WebGL, ou dessin 2D figé (déplacé ensuite en CSS)
    let gl = null, prog = null;
    if (!cfg.css) {
      // Les shaders d'orbe écrivent leurs lueurs en alpha prémultiplié (rgb = couleur × alpha) :
      // on les compose tels quels, sans second mélange (qui assombrissait le halo).
      gl = getWebGL(orbCanvas, { alpha: true, premultipliedAlpha: true });
      prog = gl && createProgram(gl, VERTEX_SHADER, ORB_SHADERS[orbStyle] || ORB_SHADERS.classic);
      if (prog) {
        gl.viewport(0, 0, orbCanvas.width, orbCanvas.height);
        gl.clearColor(0, 0, 0, 0);
      }
    }
    const draw2D = () => {
      const ctx = orbCanvas.getContext('2d');
      const s = (r * k) / 16, c = orbCanvas.width / 2;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, orbCanvas.width, orbCanvas.height);
      ctx.setTransform(s, 0, 0, s, c - 24 * s, c - 24 * s);
      drawGlow2D(ctx, props.current.orbColor);
      drawOrb2D(ctx, orbStyle, props.current.orbColor);
    };
    if (!prog) draw2D();

    let viewW = 0, viewH = 0;
    const resizeTrace = () => {
      viewW = window.innerWidth; viewH = window.innerHeight;
      traceCanvas.width = Math.round(viewW * kt);
      traceCanvas.height = Math.round(viewH * kt);
    };
    resizeTrace();
    window.addEventListener('resize', resizeTrace);

    const samples = [];
    let raf = 0, last = 0, prevValue = -1, direction = 1, drawnColor = null, lastTraceKey = '';
    const start = performance.now();
    const interval = 1000 / cfg.orbFps;

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (now - last < interval - 2) return;
      last = now;
      const p = props.current;
      const { t, value } = p.getFrame();
      const { orbX, centerY, amplitude, margin } = layout(viewW, viewH);
      const y = centerY - value * amplitude;
      if (Math.abs(value - prevValue) > 0.002) direction = value > prevValue ? 1 : -1;
      prevValue = value;

      // Orbe : déplacé par le compositeur (transform), redessiné seulement dans son petit canvas
      orbCanvas.style.transform = `translate3d(${orbX - S / 2}px, ${y - S / 2}px, 0)`;
      orbCanvas.style.visibility = p.showOrb ? 'visible' : 'hidden';
      if (p.showOrb && prog) {
        const u = prog.uniforms;
        gl.uniform2f(u.u_resolution, orbCanvas.width, viewH * k);
        gl.uniform2f(u.u_orbPos, orbCanvas.width / 2, orbCanvas.height / 2);
        gl.uniform1f(u.u_orbSize, r * k);
        gl.uniform1f(u.u_time, (now - start) / 1000);
        if (u.u_orbColor) gl.uniform3f(u.u_orbColor, ...rgb01(p.orbColor));
        if (u.u_breath) gl.uniform1f(u.u_breath, value);
        if (u.u_direction) gl.uniform1f(u.u_direction, direction);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      } else if (!prog && drawnColor !== p.orbColor) {
        drawnColor = p.orbColor;
        draw2D();
      }

      // Trace : échantillons (temps, position) ; x = position de l'orbe moins le temps écoulé × vitesse
      if (t >= 0 && (!samples.length || t - samples[samples.length - 1].t >= SAMPLE_DT)) samples.push({ t, v: value });
      if (t < 0) samples.length = 0;
      const speed = (orbX - margin / 2) / (HISTORY_CYCLES * p.cycleDuration);
      while (samples.length && (t - samples[0].t) * speed > orbX + 20) samples.shift();
      const key = `${t.toFixed(3)}|${viewW}|${viewH}|${p.showTrace}|${p.orbColor}`;
      if (key === lastTraceKey) return; // en pause : rien ne change
      lastTraceKey = key;
      traceCtx.setTransform(kt, 0, 0, kt, 0, 0);
      traceCtx.clearRect(0, 0, viewW, viewH);
      if (p.showTrace && samples.length > 1) {
        const pts = samples.map((s) => [orbX - (t - s.t) * speed, centerY - s.v * amplitude]);
        pts.push([orbX, y]);
        drawTrace(traceCtx, pts, p.orbColor);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resizeTrace);
      prog?.dispose();
    };
  }, [orbStyle, orbSize, tier, glEpoch]);

  return (
    <>
      <canvas ref={traceRef} className="fixed inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }} aria-hidden="true" />
      <canvas key={tier === 'none' ? '2d' : 'gl'} ref={orbRef} className="fixed left-0 top-0 pointer-events-none" aria-hidden="true"
        style={{ zIndex: 2, willChange: 'transform', maskImage: 'radial-gradient(closest-side, #000 72%, transparent 100%)', WebkitMaskImage: 'radial-gradient(closest-side, #000 72%, transparent 100%)' }} />
    </>
  );
};

// Trace dessinée par tranches (épaisseur et opacité croissantes vers la tête), sans filtre de flou :
// une dizaine de tracés au lieu d'un par segment.
const BUCKETS = 10;
function drawTrace(ctx, pts, hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const n = pts.length;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = (from, to) => {
    ctx.beginPath();
    ctx.moveTo(pts[from][0], pts[from][1]);
    for (let i = from + 1; i <= to; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  };
  for (let k = 0; k < BUCKETS; k++) {
    const from = Math.floor((k * (n - 1)) / BUCKETS);
    const to = Math.floor(((k + 1) * (n - 1)) / BUCKETS);
    if (to <= from) continue;
    const f = (k + 1) / BUCKETS;
    const lift = Math.floor(60 * f);
    // lueur large et diffuse sur la partie récente
    if (k >= BUCKETS - 3) {
      path(from, to);
      ctx.strokeStyle = `rgba(${r},${g},${b},${0.12 * f})`;
      ctx.lineWidth = 8 * 2.5 * f;
      ctx.stroke();
    }
    path(from, to);
    ctx.strokeStyle = `rgba(${Math.min(255, r + lift)},${Math.min(255, g + lift)},${Math.min(255, b + lift)},${0.15 + 0.7 * f})`;
    ctx.lineWidth = 0.5 + 7.5 * f * f;
    ctx.stroke();
  }
  // cœur lumineux à la tête
  if (n > 3) {
    path(n - 4, n - 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}
