  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_time * u_speed;
    float breath = 0.5 + sin(t * 0.5) * 0.2;
    
    vec3 col = mix(vec3(0.0, 0.03, 0.06), vec3(0.0, 0.12, 0.2), uv.y);
    
    // Caustics
    float caustic = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 p = uv * (3.0 + fi) + vec2(t * 0.3, t * 0.2);
      caustic += pow(abs(sin(fbm4(p) * 6.28 + t)), 6.0) * 0.12;
    }
    col += vec3(0.15, 0.4, 0.5) * caustic * smoothstep(0.0, 0.5, uv.y) * (0.6 + breath * 0.4);
    
    // God rays
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float rayX = 0.1 + fi * 0.12 + sin(t * 0.15 + fi) * 0.02;
      float ray = smoothstep(0.025, 0.0, abs(uv.x - rayX)) * (1.0 - uv.y) * 0.12;
      col += vec3(0.2, 0.4, 0.5) * ray;
    }
    
    // Particles
    for (int i = 0; i < 20; i++) {
      float fi = float(i);
      vec2 pos = vec2(hash(vec2(fi, 0.0)), hash(vec2(fi, 1.0)));
      pos.x = fract(pos.x + t * 0.015);
      pos.y = fract(pos.y + t * 0.008 + sin(t * 0.3 + fi) * 0.01);
      float d = length(uv - pos);
      col += vec3(0.4, 0.6, 0.8) * smoothstep(0.003, 0.0, d) * 0.4;
    }
    
    // Bioluminescence
    for (int i = 0; i < 15; i++) {
      float fi = float(i);
      vec2 pos = vec2(hash(vec2(fi, 10.0)), 0.5 + hash(vec2(fi, 11.0)) * 0.5);
      float pulse = sin(t * 2.5 + fi * 1.2) * 0.5 + 0.5;
      col += vec3(0.1, 0.6, 0.4) * exp(-length(uv - pos) * 25.0) * pulse * 0.5;
    }
    
    gl_FragColor = vec4(col, 1.0);
  }
