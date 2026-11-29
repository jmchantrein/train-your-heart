  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec3 col = mix(vec3(0.02, 0.02, 0.05), vec3(0.05, 0.04, 0.08), uv.y);
    
    // Subtle static stars
    col += vec3(0.8, 0.85, 1.0) * starField(150.0, 0.65, 1.0, 0.0, 0.0, 0.0, 0.0) * 0.6;
    
    gl_FragColor = vec4(col, 1.0);
  }
