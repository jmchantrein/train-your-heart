import { useEffect, useState } from 'react';

// Options WebGL communes : demande le GPU performant (GPU dédié sur les machines bi-GPU),
// et coupe les tampons inutiles pour des shaders plein écran.
const GL_OPTIONS = { powerPreference: 'high-performance', antialias: false, depth: false, stencil: false };

export const getWebGL = (canvas, extra = {}) =>
  canvas.getContext('webgl', { ...GL_OPTIONS, ...extra }) || canvas.getContext('experimental-webgl', { ...GL_OPTIONS, ...extra });

// Rendu logiciel = navigateur sans accélération matérielle (GPU absent ou sur liste noire, pilote manquant, option désactivée).
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i;

let gpuInfo = null;
export const detectGpu = () => {
  if (gpuInfo) return gpuInfo;
  const canvas = document.createElement('canvas');
  const gl = getWebGL(canvas);
  if (!gl) return (gpuInfo = { webgl: false, software: true, renderer: '' });
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return (gpuInfo = { webgl: true, software: SOFTWARE_RENDERER.test(renderer), renderer });
};

// ------------------------------------------------------------------ niveaux de qualité
// scale : pixels rendus par pixel CSS pour le fond (les fonds sont flous : une basse résolution passe inaperçue).
// adaptive : la résolution baisse si les images/s chutent, remonte quand il y a de la marge.
// still : le fond est rendu une fois, puis figé. Libellés : tier.<clé> dans locales.js.
export const TIERS = {
  high:    { scale: 1,    minScale: 0.4, fps: 30, adaptive: true,  orbFps: 60, dprCap: 2 },
  eco:     { scale: 0.4,  minScale: 0.2, fps: 20, adaptive: true,  orbFps: 30, dprCap: 1 },
  minimal: { scale: 0.5,  minScale: 0.5, fps: 0,  still: true,     orbFps: 30, dprCap: 1 },
  none:    { css: true, fps: 0, still: true, orbFps: 30, dprCap: 1 },
};

const reducedMotionQuery = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');

export const resolveTier = (setting = 'auto') => {
  const gpu = detectGpu();
  if (!gpu.webgl) return 'none';
  if (setting !== 'auto') return TIERS[setting] ? setting : 'high';
  if (reducedMotionQuery()?.matches) return 'minimal';
  return gpu.software ? 'eco' : 'high';
};

// Suit le réglage de l'utilisateur et la préférence système « réduire les animations ».
export const useTier = (setting) => {
  const [tier, setTier] = useState(() => resolveTier(setting));
  useEffect(() => {
    setTier(resolveTier(setting));
    const mq = reducedMotionQuery();
    const onChange = () => setTier(resolveTier(setting));
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [setting]);
  return tier;
};

// Plafond de pixels du fond : au-delà (écrans 4K), on réduit la résolution d'emblée.
const MAX_BG_PIXELS = 2.2e6;
export const initialScale = (tier, w, h) => Math.min(TIERS[tier].scale, Math.sqrt(MAX_BG_PIXELS / Math.max(1, w * h)));

// Résolution adaptative : moyenne glissante de l'intervalle entre images, avec hystérésis.
export const createAdaptiveScaler = (tier, start) => {
  const { fps, minScale, scale: maxScale } = TIERS[tier];
  const target = 1000 / fps;
  let scale = start, ema = target, last = 0, slowSince = 0, fastSince = 0, holdUntil = 0;
  return {
    get scale() { return scale; },
    // Appelé à chaque image dessinée ; renvoie la nouvelle échelle si elle change, sinon null.
    frame(now) {
      if (last) ema = ema * 0.9 + Math.min(now - last, 1000) * 0.1;
      last = now;
      if (ema > target * 1.35) {
        fastSince = 0;
        slowSince ||= now;
        if (now - slowSince > 1500 && scale > minScale) {
          scale = Math.max(minScale, scale * 0.75);
          slowSince = 0; holdUntil = now + 10000; ema = target;
          return scale;
        }
      } else if (ema < target * 1.1) {
        slowSince = 0;
        fastSince ||= now;
        if (now - fastSince > 5000 && now > holdUntil && scale < maxScale) {
          scale = Math.min(maxScale, scale * 1.15);
          fastSince = 0;
          return scale;
        }
      }
      return null;
    },
    reset() { last = 0; ema = target; slowSince = fastSince = 0; },
  };
};

// Mobile : le système peut retirer le contexte GPU (app en arrière-plan).
// Renvoie un compteur qui s'incrémente à la restauration, à mettre dans les deps de l'effet d'init WebGL.
export const useContextRestore = (canvasRef) => {
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onLost = (e) => e.preventDefault();
    const onRestored = () => setEpoch((n) => n + 1);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [canvasRef]);
  return epoch;
};

// Compile et lie un programme ; null (avec erreur en console) si échec.
export const createProgram = (gl, vertexSrc, fragmentSrc) => {
  const compile = (src, type) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error('Shader :', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(vertexSrc, gl.VERTEX_SHADER);
  const fs = compile(fragmentSrc, gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    console.error('Programme :', gl.getProgramInfoLog(program));
    return null;
  }
  // Quad plein cadre
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.useProgram(program);
  const uniforms = {};
  const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  const dispose = () => {
    gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteBuffer(buffer);
  };
  return { program, uniforms, dispose };
};
