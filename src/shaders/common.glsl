  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_speed;
  uniform float u_scale; // pixels rendus par pixel CSS (résolution adaptative)
  
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  
  float fbm3(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.0;
      a *= 0.5;
    }
    return v;
  }
  
  float fbm4(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.0;
      a *= 0.5;
    }
    return v;
  }
  
  float fbm5(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.0;
      a *= 0.5;
    }
    return v;
  }
  
  vec3 hsl2rgb(float h, float s, float l) {
    vec3 rgb = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return l + s * (rgb - 0.5) * (1.0 - abs(2.0 * l - 1.0));
  }

  // Champ d'étoiles en grille : une seule cellule évaluée par pixel (coût constant),
  // tailles en pixels CSS → étoiles rondes, et au moins ~1 pixel rendu même en basse résolution.
  // cellPx : taille de cellule ; density : proba d'une étoile par cellule ; sizePx : rayon moyen ;
  // haloPx : halo exponentiel (0 = aucun) ; twinkleAmt : 0 = fixe, 1 = scintillement complet.
  float starField(float cellPx, float density, float sizePx, float haloPx, float t, float twinkleSpeed, float twinkleAmt) {
    vec2 p = gl_FragCoord.xy / u_scale;
    vec2 cell = floor(p / cellPx);
    float h = hash(cell + 17.0);
    if (h > density) return 0.0;
    vec2 pos = (cell + 0.15 + 0.7 * vec2(hash(cell + 3.1), hash(cell + 7.7))) * cellPx;
    float s = sizePx * (0.5 + hash(cell + 11.3));
    float sEff = max(s, 1.2 / u_scale);
    float d = length(p - pos);
    float twinkle = 1.0 - twinkleAmt * (0.5 + 0.5 * sin(t * twinkleSpeed + h * 60.0));
    float halo = haloPx > 0.0 ? exp(-d / haloPx) * 0.25 : 0.0;
    return (smoothstep(sEff, 0.0, d) * (s * s) / (sEff * sEff) + halo) * twinkle;
  }

  // Rayons de soleil en éventail depuis `sun` (hors cadre, au-dessus), dans un repère à pixels carrés.
  // Deux bruits angulaires qui glissent en sens opposés : les rayons naissent, s'élargissent et s'effacent.
  // density : nombre de rayons (à augmenter sur écran étroit, où l'éventail visible est plus fermé).
  float sunRays(vec2 p, vec2 sun, float t, float density) {
    vec2 d = p - sun;
    float a = atan(d.x, -d.y);
    float wide = noise(vec2(a * 7.0 * density + t * 0.21, t * 0.13));
    float fine = noise(vec2(a * 19.0 * density - t * 0.33, 4.0 + t * 0.19));
    return smoothstep(0.42, 0.95, wide * 0.65 + fine * 0.5);
  }
