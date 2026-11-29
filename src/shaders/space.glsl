  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_time * u_speed;
    float breath = 0.5 + sin(t * 0.5) * 0.2;
    
    vec3 col = vec3(0.008, 0.008, 0.02);
    
    // Nebulae
    vec2 nebPos[3];
    nebPos[0] = vec2(0.3, 0.4);
    nebPos[1] = vec2(0.7, 0.55);
    nebPos[2] = vec2(0.45, 0.25);
    float nebHues[3];
    nebHues[0] = 0.8; nebHues[1] = 0.6; nebHues[2] = 0.9;
    
    for (int n = 0; n < 3; n++) {
      vec2 np = nebPos[n] + vec2(sin(t * 0.05), cos(t * 0.04)) * 0.02;
      for (int layer = 0; layer < 4; layer++) {
        float fl = float(layer);
        float size = 0.3 - fl * 0.05;
        float d = length(uv - np - vec2(sin(fl), cos(fl)) * fl * 0.02);
        float intensity = exp(-d * d / (size * size * 0.4)) * (0.12 - fl * 0.025);
        col += hsl2rgb(nebHues[n] + fl * 0.02, 0.7, 0.4) * intensity * (0.7 + breath * 0.3);
      }
    }
    
    // Stars (la couche de grosses étoiles a un halo bleuté)
    col += vec3(1.0) * (starField(75.0, 0.65, 1.4, 0.0, t, 1.5, 0.8) + starField(130.0, 0.6, 1.8, 0.0, t, 1.5, 0.8));
    col += mix(vec3(1.0), vec3(0.4, 0.45, 0.6), 0.3) * starField(200.0, 0.5, 2.6, 10.0, t, 1.5, 0.8);
    
    gl_FragColor = vec4(col, 1.0);
  }
