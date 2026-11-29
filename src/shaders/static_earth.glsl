  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    
    // Warm earth tones gradient
    vec3 col = mix(
      vec3(0.12, 0.08, 0.05),
      vec3(0.08, 0.06, 0.04),
      uv.y
    );
    
    // Subtle texture
    float tex = fbm3(uv * 5.0) * 0.05;
    col += vec3(tex * 0.8, tex * 0.6, tex * 0.3);
    
    gl_FragColor = vec4(col, 1.0);
  }
