  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_time * u_speed;
    float breath = 0.5 + sin(t * 0.5) * 0.2;
    
    vec3 col = mix(vec3(0.01, 0.03, 0.01), vec3(0.03, 0.08, 0.04), uv.y);
    
    // Light shafts
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float shaftX = 0.15 + fi * 0.15 + sin(t * 0.08 + fi) * 0.02;
      float shaft = smoothstep(0.03, 0.0, abs(uv.x - shaftX)) * (1.0 - uv.y) * 0.2;
      col += vec3(0.2, 0.4, 0.15) * shaft;
    }
    
    // Mist
    float mist = fbm3(vec2(uv.x * 3.0 + t * 0.05, uv.y * 2.0));
    col += vec3(0.1, 0.2, 0.1) * mist * smoothstep(0.6, 0.3, uv.y) * 0.2;
    
    // Fireflies
    for (int i = 0; i < 35; i++) {
      float fi = float(i);
      vec2 pos = vec2(hash(vec2(fi, 0.0)), 0.2 + hash(vec2(fi, 1.0)) * 0.6);
      pos.x += sin(t * 0.8 + fi * 0.4) * 0.04;
      pos.y += cos(t * 0.6 + fi * 0.3) * 0.03;
      float pulse = sin(t * 3.0 + fi * 1.8);
      if (pulse > 0.3) {
        float intensity = (pulse - 0.3) / 0.7 * (0.5 + breath * 0.5);
        col += vec3(0.5, 0.8, 0.2) * exp(-length(uv - pos) * 50.0) * intensity;
      }
    }
    
    gl_FragColor = vec4(col, 1.0);
  }
