  // Sous la surface : le soleil est au-dessus du cadre. Sa lumière dessine un réseau mouvant sous la surface,
  // descend en rayons inclinés qui ondulent avec la houle, puis s'éteint dans le bleu profond.
  float ridge(vec2 q) { return 1.0 - abs(2.0 * noise(q) - 1.0); }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / u_resolution.y;
    float t = u_time * u_speed * 2.5; // l'eau miroite nettement dès la vitesse minimale du réglage (20 %)
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y); // pixels carrés ; y = 1 : surface, y = 0 : fond
    float depth = 1.0 - uv.y;
    float zoom = clamp(1.3 / aspect, 1.0, 2.5); // écran étroit (téléphone) : motifs resserrés

    // Le soleil dérive lentement : l'inclinaison des rayons change au fil de la séance
    vec2 sun = vec2(-0.22 * aspect + 0.12 * sin(t * 0.07), 1.45);

    // Eau : bleu nuit au fond, turquoise sous la surface, clarté diffuse sous le soleil
    vec3 col = mix(vec3(0.0, 0.02, 0.05), vec3(0.0, 0.16, 0.25), pow(uv.y, 1.6));
    float glow = exp(-length(p - vec2(sun.x * 0.8, 1.05)) * 2.2);
    col += vec3(0.05, 0.3, 0.34) * glow;

    // Surface vue du dessous, en perspective : réseau de lumière porté par la houle
    float k = 1.0 / (depth + 0.22);
    vec2 q = vec2(p.x * k, k) * 2.6 * zoom;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8); // deux couches tournées en sens opposés : masque la grille du bruit
    float net = ridge(rot * q + vec2(t * 0.22, t * 0.16)) * ridge(q * rot * 1.6 + vec2(-t * 0.19, t * 0.12) + 3.7);
    col += vec3(0.25, 0.6, 0.6) * pow(net, 2.5) * smoothstep(0.45, 0.0, depth) * (0.25 + glow);

    // Rayons : absorbés en profondeur, plus vifs près du soleil
    float rays = sunRays(p, sun, t, zoom);
    col += vec3(0.16, 0.5, 0.52) * rays * exp(-depth * 2.4) * (0.35 + 0.9 * glow);

    // Particules en suspension : dérive lente, éclairées par la lumière qui reste
    for (int i = 0; i < 24; i++) {
      float fi = float(i);
      vec2 pos = vec2(hash(vec2(fi, 0.0)), hash(vec2(fi, 1.0)));
      pos.x = fract(pos.x + t * 0.006 + sin(t * 0.11 + fi) * 0.01);
      pos.y = fract(pos.y + t * 0.004 * (0.5 + hash(vec2(fi, 2.0))));
      float size = (1.2 + 2.2 * hash(vec2(fi, 3.0))) / u_resolution.y * u_scale;
      float d = length((uv - pos) * vec2(aspect, 1.0));
      col += vec3(0.5, 0.75, 0.8) * smoothstep(size, 0.0, d) * (0.1 + 0.3 * pos.y);
    }

    gl_FragColor = vec4(col, 1.0);
  }
