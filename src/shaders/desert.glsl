  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    uv.y = 1.0 - uv.y; // scène décrite de haut en bas : ciel (0) → dunes (1)
    float t = u_time * u_speed;
    
    vec3 col = mix(vec3(0.02, 0.02, 0.06), vec3(0.05, 0.04, 0.1), uv.y * 0.7);
    
    // Milky Way
    float centerLine = uv.x * 0.35 + 0.15;
    float distFromCenter = abs(uv.y - centerLine) / 0.12;
    if (distFromCenter < 1.0 && uv.y < 0.65) {
      float milky = fbm5(uv * 12.0 + t * 0.02);
      col += vec3(0.4, 0.35, 0.5) * milky * (1.0 - distFromCenter) * 0.35;
    }
    
    // Stars (3 couches de tailles croissantes)
    float stars = starField(60.0, 0.65, 1.2, 0.0, t, 2.0, 1.0)
                + starField(100.0, 0.55, 1.6, 0.0, t, 2.0, 1.0)
                + starField(190.0, 0.6, 2.2, 0.0, t, 2.0, 1.0);
    col += vec3(1.0) * stars * step(uv.y, 0.65);
    
    // Dunes
    float duneY = 0.68;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      duneY += sin(uv.x * (4.0 + fi * 2.5) + fi) * (0.04 - fi * 0.01);
    }
    if (uv.y > duneY) {
      col = mix(vec3(0.1, 0.07, 0.04), vec3(0.05, 0.03, 0.02), (uv.y - duneY) * 4.0);
    }
    
    gl_FragColor = vec4(col, 1.0);
  }
