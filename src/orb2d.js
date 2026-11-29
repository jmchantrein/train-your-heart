// Dessin 2D des orbes (Canvas 2D, sans WebGL) : aperçus des réglages et repli quand WebGL est indisponible.
// Dessine dans un repère 48×48 centré en (24, 24), rayon 16 : l'appelant met à l'échelle avec setTransform.

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const shade = (hex, k) => `rgb(${hexToRgb(hex).map((c) => Math.round(k > 1 ? c + (255 - c) * (k - 1) : c * k)).join(',')})`;

export const drawOrb2D = (ctx, orbStyle, color = '#8b5cf6') => {
  const cx = 24, cy = 24, radius = 16;
  switch(orbStyle) {
    case 'classic':
      const classicGrad = ctx.createRadialGradient(cx - 4, cy - 4, 0, cx, cy, radius);
      classicGrad.addColorStop(0, '#ffffff');
      classicGrad.addColorStop(0.3, shade(color, 1.6));
      classicGrad.addColorStop(0.7, color);
      classicGrad.addColorStop(1, shade(color, 0.75));
      ctx.fillStyle = classicGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      break;
      
    case 'crystal':
      // Crystal sphere with prismatic glow
      const crystalGrad = ctx.createRadialGradient(cx - 4, cy - 4, 0, cx, cy, radius);
      crystalGrad.addColorStop(0, '#ffffff');
      crystalGrad.addColorStop(0.2, '#e0e7ff');
      crystalGrad.addColorStop(0.5, '#c7d2fe');
      crystalGrad.addColorStop(0.8, '#a5b4fc');
      crystalGrad.addColorStop(1, '#818cf8');
      ctx.fillStyle = crystalGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      // Prismatic sparkles
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const hue = (i / 5) * 360;
        ctx.fillStyle = `hsla(${hue}, 90%, 75%, 0.6)`;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * 8, cy + Math.sin(angle) * 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 5, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
      
    case 'fire':
      // Fire orb with tall flame and hemispherical base
      // Hemispherical base
      const baseGrad = ctx.createRadialGradient(cx, cy + 4, 0, cx, cy + 4, radius * 0.9);
      baseGrad.addColorStop(0, '#fef08a');
      baseGrad.addColorStop(0.4, '#f97316');
      baseGrad.addColorStop(0.8, '#ea580c');
      baseGrad.addColorStop(1, '#dc2626');
      ctx.fillStyle = baseGrad;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, radius * 0.8, 0, Math.PI, false); // Bottom hemisphere
      ctx.fill();
      
      // Tall flame pointing up
      const flameGrad = ctx.createLinearGradient(cx, cy - radius * 1.3, cx, cy + 6);
      flameGrad.addColorStop(0, '#fef08a');
      flameGrad.addColorStop(0.3, '#fbbf24');
      flameGrad.addColorStop(0.6, '#f97316');
      flameGrad.addColorStop(1, '#ea580c');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 1.3); // Pointed tip
      ctx.bezierCurveTo(cx + radius * 0.5, cy - radius * 0.5, cx + radius * 0.7, cy + 2, cx + radius * 0.6, cy + 6);
      ctx.lineTo(cx - radius * 0.6, cy + 6);
      ctx.bezierCurveTo(cx - radius * 0.7, cy + 2, cx - radius * 0.5, cy - radius * 0.5, cx, cy - radius * 1.3);
      ctx.fill();
      
      // Hot white core
      ctx.fillStyle = 'rgba(255,255,240,0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
      
    case 'water':
      // 3D water sphere
      const waterGrad = ctx.createRadialGradient(cx - 4, cy - 4, 0, cx, cy, radius);
      waterGrad.addColorStop(0, '#e0f2fe');
      waterGrad.addColorStop(0.3, '#7dd3fc');
      waterGrad.addColorStop(0.6, '#0ea5e9');
      waterGrad.addColorStop(0.85, '#0369a1');
      waterGrad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      // Caustic patterns
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + (i - 1) * 4, cy + 2, 6 + i * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Main highlight
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(cx - 5, cy - 5, 4, 0, Math.PI * 2);
      ctx.fill();
      // Secondary highlight  
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 8, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
      
    case 'lotus':
      // 3/4 view lotus flower
      // Outer petals (behind)
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const petalX = cx + Math.cos(angle) * 10;
        const petalY = cy + Math.sin(angle) * 6 - 2; // Flattened for 3/4 view
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath();
        ctx.ellipse(petalX, petalY, 7, 4, angle * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Inner petals (front)
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        const petalX = cx + Math.cos(angle) * 6;
        const petalY = cy + Math.sin(angle) * 4 - 1;
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.ellipse(petalX, petalY, 6, 3.5, angle * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Center pod (3/4 view - ellipse)
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Seeds on pod
      ctx.fillStyle = '#65a30d';
      for (let i = 0; i < 4; i++) {
        const seedAngle = (i / 4) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(seedAngle) * 2.5, cy + Math.sin(seedAngle) * 1.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
      
    case 'star':
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? radius : radius * 0.5;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      // Glow center
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
};

// Halo autour de l'orbe (repli plein écran) : remplace la lueur calculée par le shader.
export const drawGlow2D = (ctx, color = '#8b5cf6') => {
  const [r, g, b] = hexToRgb(color);
  const grad = ctx.createRadialGradient(24, 24, 8, 24, 24, 24 * 4);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.45)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(-72, -72, 192, 192);
};
