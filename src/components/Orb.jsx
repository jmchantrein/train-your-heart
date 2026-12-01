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
        drawTrace(traceCtx, pts, p.orbColor, orbX);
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

// Trace : un ruban continu (polygone) dont la largeur et l'opacité croissent du bord gauche vers l'orbe.
// L'abscisse suit le temps : un simple dégradé horizontal donne le fondu, sans raccord visible ni filtre de flou.
const HALF_WIDTH = 4; // demi-largeur à la tête, px
function drawTrace(ctx, pts, hex, headX) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const n = pts.length;
  // Par point : normale (perpendiculaire à la courbe) et demi-largeur de base, affinée au tout début de la trace.
  const nx = new Float32Array(n), ny = new Float32Array(n), w = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
    const dx = c[0] - a[0], dy = c[1] - a[1], len = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / len; ny[i] = dx / len;
    const f = Math.min(1, Math.max(0, pts[i][0] / headX));
    w[i] = (0.06 + 0.94 * f * f) * Math.min(1, i / 8);
  }
  // Bord lissé : courbes passant par les milieux des segments.
  const edge = (k, from, to, step) => {
    let px = pts[from][0] + nx[from] * w[from] * k, py = pts[from][1] + ny[from] * w[from] * k;
    ctx.lineTo(px, py);
    for (let i = from + step; i !== to + step; i += step) {
      const x = pts[i][0] + nx[i] * w[i] * k, y = pts[i][1] + ny[i] * w[i] * k;
      ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y;
    }
    ctx.lineTo(px, py);
  };
  const head = pts[n - 1], angle = Math.atan2(ny[n - 1], nx[n - 1]);
  const ribbon = (halfWidth, lift, alpha) => {
    const grad = ctx.createLinearGradient(0, 0, headX, 0);
    const col = [r, g, b].map((c) => Math.min(255, c + lift)).join(',');
    grad.addColorStop(0, `rgba(${r},${g},${b},0)`);
    grad.addColorStop(1, `rgba(${col},${alpha})`);
    ctx.beginPath();
    edge(halfWidth, 0, n - 1, 1);
    ctx.arc(head[0], head[1], halfWidth * w[n - 1], angle, angle + Math.PI, true); // tête arrondie
    edge(-halfWidth, n - 1, 0, -1);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  };
  ribbon(HALF_WIDTH * 3.2, 0, 0.1);  // lueur large
  ribbon(HALF_WIDTH * 1.8, 20, 0.16); // lueur proche
  ribbon(HALF_WIDTH, 60, 0.85);       // corps
  // cœur clair, qui s'allume vers la tête
  const core = ctx.createLinearGradient(headX * 0.7, 0, headX, 0);
  core.addColorStop(0, 'rgba(255,255,255,0)');
  core.addColorStop(1, 'rgba(255,255,255,0.55)');
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  edge(0, 0, n - 1, 1);
  ctx.strokeStyle = core;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke();
}
