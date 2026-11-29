  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_time * u_speed * 0.3;
    float breath = 0.5 + sin(t * 0.2) * 0.2;
    
    // Dark polar sky
    vec3 col = mix(vec3(0.0, 0.02, 0.06), vec3(0.02, 0.04, 0.12), uv.y);
    
    // Stars
    col += vec3(1.0, 1.0, 0.95) * starField(100.0, 0.65, 1.4, 0.0, t, 2.5, 1.0) * step(uv.y, 0.75);
    
    // Aurora curtains - multiple layers
    for (int layer = 0; layer < 4; layer++) {
      float fl = float(layer);
      float layerOffset = fl * 0.06;
      
      // Wave pattern for curtain shape
      float wave = 0.0;
      wave += sin(uv.x * 3.0 + t * 0.5 + fl) * 0.08;
      wave += sin(uv.x * 7.0 + t * 0.8 + fl * 2.0) * 0.04;
      wave += sin(uv.x * 15.0 + t * 1.2 + fl * 3.0) * 0.02;
      wave += fbm3(vec2(uv.x * 2.0 + t * 0.2, fl)) * 0.1;
      
      // Curtain vertical position
      float curtainBase = 0.35 + layerOffset + wave;
      float curtainTop = curtainBase + 0.25 - fl * 0.03;
      
      // Curtain mask
      float curtain = smoothstep(curtainBase - 0.02, curtainBase + 0.05, uv.y);
      curtain *= smoothstep(curtainTop + 0.05, curtainTop - 0.1, uv.y);
      
      // Vertical streaks (characteristic of aurora)
      float streaks = 0.7 + 0.3 * sin(uv.x * 80.0 + fl * 20.0 + t);
      curtain *= streaks;
      
      // Color gradient: green at bottom, blue/purple at top
      float heightInCurtain = (uv.y - curtainBase) / (curtainTop - curtainBase);
      heightInCurtain = clamp(heightInCurtain, 0.0, 1.0);
      
      vec3 auroraGreen = vec3(0.2, 0.9, 0.4);
      vec3 auroraCyan = vec3(0.2, 0.7, 0.8);
      vec3 auroraPurple = vec3(0.6, 0.3, 0.8);
      
      vec3 auroraCol = mix(auroraGreen, auroraCyan, heightInCurtain);
      auroraCol = mix(auroraCol, auroraPurple, heightInCurtain * heightInCurtain);
      
      // Add time-based color shift
      float colorShift = sin(t * 0.3 + fl * 0.5) * 0.1;
      auroraCol = mix(auroraCol, vec3(0.3, 0.8, 0.5), colorShift + 0.1);
      
      // Intensity varies with breath
      float intensity = 0.15 - fl * 0.02;
      intensity *= (0.6 + breath * 0.4);
      
      col += auroraCol * curtain * intensity;
    }
    
    // Bright edge glow at curtain base
    float edgeY = 0.38 + sin(uv.x * 5.0 + t * 0.5) * 0.03;
    float edge = smoothstep(0.03, 0.0, abs(uv.y - edgeY)) * smoothstep(0.2, 0.4, uv.y);
    col += vec3(0.4, 1.0, 0.6) * edge * 0.25 * breath;
    
    // Horizon glow
    float horizonGlow = smoothstep(0.3, 0.0, uv.y) * 0.15;
    col += vec3(0.1, 0.2, 0.15) * horizonGlow;
    
    gl_FragColor = vec4(col, 1.0);
  }
