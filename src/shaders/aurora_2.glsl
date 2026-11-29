  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float t = u_time * u_speed * 0.3;
    float breath = 0.5 + sin(t * 0.2) * 0.2;
    
    // Deep polar night sky
    vec3 col = mix(vec3(0.0, 0.02, 0.06), vec3(0.02, 0.04, 0.12), uv.y);
    
    // Stars with slight color variation
    col += mix(vec3(0.8, 0.85, 1.0), vec3(1.0, 0.95, 0.85), uv.x) * starField(160.0, 0.6, 1.3, 0.0, t, 2.0, 0.8) * step(0.2, uv.y);
    
    // Aurora curtains - 6 layers with realistic color transitions
    for (int layer = 0; layer < 4; layer++) {
      float fl = float(layer);
      float layerOffset = fl * 0.05;
      
      // Wave pattern for curtain shape
      float wave = 0.0;
      wave += sin(uv.x * 3.5 + t * 0.4 + fl * 0.8) * 0.07;
      wave += sin(uv.x * 8.0 + t * 0.7 + fl * 1.5) * 0.035;
      wave += sin(uv.x * 18.0 + t * 1.0 + fl * 2.5) * 0.018;
      wave += fbm3(vec2(uv.x * 2.5 + t * 0.15, fl * 0.5)) * 0.08;
      
      // Curtain vertical position
      float curtainBase = 0.32 + layerOffset + wave;
      float curtainTop = curtainBase + 0.35 - fl * 0.025;
      
      // Curtain mask with soft edges
      float curtain = smoothstep(curtainBase - 0.03, curtainBase + 0.06, uv.y);
      curtain *= smoothstep(curtainTop + 0.08, curtainTop - 0.12, uv.y);
      
      // Vertical streaks (characteristic of aurora)
      float streaks = 0.65 + 0.35 * sin(uv.x * 60.0 + fl * 15.0 + t * 0.5);
      curtain *= streaks;
      
      // Height within curtain (0 = bottom, 1 = top)
      float heightInCurtain = (uv.y - curtainBase) / (curtainTop - curtainBase);
      heightInCurtain = clamp(heightInCurtain, 0.0, 1.0);
      
      // Scientific aurora colors by altitude
      vec3 auroraPink = vec3(0.95, 0.35, 0.55);    // Nitrogen, <100km (bottom edge)
      vec3 auroraGreen = vec3(0.2, 0.95, 0.45);    // Oxygen, 100-200km (most common)
      vec3 auroraCyan = vec3(0.25, 0.85, 0.75);    // Transition
      vec3 auroraPurple = vec3(0.5, 0.3, 0.85);    // Nitrogen ions (upper)
      vec3 auroraRed = vec3(0.85, 0.2, 0.25);      // Oxygen, 300-400km (top)
      
      // Smooth color gradient based on height
      vec3 auroraCol = auroraPink;
      auroraCol = mix(auroraCol, auroraGreen, smoothstep(0.0, 0.25, heightInCurtain));
      auroraCol = mix(auroraCol, auroraCyan, smoothstep(0.25, 0.5, heightInCurtain));
      auroraCol = mix(auroraCol, auroraPurple, smoothstep(0.5, 0.75, heightInCurtain));
      auroraCol = mix(auroraCol, auroraRed, smoothstep(0.75, 1.0, heightInCurtain));
      
      // Add some color variation over time
      float colorShift = sin(t * 0.25 + fl * 0.4 + uv.x * 2.0) * 0.08;
      auroraCol = mix(auroraCol, auroraGreen, colorShift + 0.05);
      
      // Intensity varies with layer and breath
      float intensity = 0.25 - fl * 0.025;
      intensity *= (0.6 + breath * 0.4);
      intensity *= 1.0 + sin(uv.x * 5.0 + t * 0.3) * 0.2; // Shimmer
      
      col += auroraCol * curtain * intensity;
    }
    
    // Bright edge glow at curtain base (pink/magenta nitrogen emission)
    float edgeY = 0.35 + sin(uv.x * 4.0 + t * 0.4) * 0.03;
    float edge = smoothstep(0.05, 0.0, abs(uv.y - edgeY)) * smoothstep(0.15, 0.35, uv.y);
    col += vec3(0.95, 0.45, 0.65) * edge * 0.35 * breath;
    
    // Secondary green glow slightly above
    float greenEdgeY = 0.42 + sin(uv.x * 6.0 + t * 0.5) * 0.02;
    float greenEdge = smoothstep(0.04, 0.0, abs(uv.y - greenEdgeY)) * smoothstep(0.25, 0.45, uv.y);
    col += vec3(0.35, 1.0, 0.55) * greenEdge * 0.3 * breath;
    
    // Horizon glow
    float horizonGlow = smoothstep(0.25, 0.0, uv.y) * 0.12;
    col += vec3(0.08, 0.15, 0.12) * horizonGlow;
    
    // Subtle reflection on snow/ice below
    if (uv.y < 0.15) {
      float reflectStrength = smoothstep(0.15, 0.0, uv.y) * 0.1;
      col += vec3(0.1, 0.2, 0.15) * reflectStrength * breath;
    }
    
    gl_FragColor = vec4(col, 1.0);
  }
