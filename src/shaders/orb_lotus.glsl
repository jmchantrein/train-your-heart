  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  uniform float u_breath;     // Position: -1 to 1
  uniform float u_direction;  // Movement direction
  
  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec2 orbCenter = u_orbPos / u_resolution.xy;
    vec2 p = uv - orbCenter;
    float aspect = u_resolution.x / u_resolution.y;
    p.x *= aspect;
    
    float dist = length(p);
    float radius = u_orbSize / u_resolution.y;
    
    vec4 col = vec4(0.0);
    
    // Opening based on breath position (0=closed, 1=open)
    float openAmount = (u_breath + 1.0) * 0.5; // 0 to 1
    openAmount = 0.15 + openAmount * 0.85; // Never fully closed
    
    // Soft glow
    float glow = exp(-dist / (radius * 3.0)) * 0.45;
    col.rgb += vec3(1.0, 0.55, 0.7) * glow;
    
    // Lotus in 3/4 view - slightly from above
    vec2 lp = p / radius;
    
    // Apply 3/4 perspective - compress Y slightly, shift center
    lp.y *= 1.3;
    lp.y += 0.15;
    
    float lpDist = length(lp);
    float lpAngle = atan(lp.y, lp.x);
    
    // Central receptacle (seed pod) - elliptical, tilted
    vec2 podPos = lp - vec2(0.0, 0.05);
    podPos.y *= 0.7; // Flatten for 3/4 view
    float pod = smoothstep(0.22, 0.15, length(podPos));
    vec3 podCol = vec3(0.85, 0.8, 0.2);
    
    // Seeds on pod
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float seedAngle = fi * 0.9 + 0.5;
      float seedR = 0.06 + fi * 0.012;
      vec2 seedPos = podPos - vec2(cos(seedAngle), sin(seedAngle) * 0.6) * seedR;
      float seed = smoothstep(0.025, 0.015, length(seedPos));
      podCol = mix(podCol, vec3(0.3, 0.5, 0.2), seed * 0.7);
    }
    
    // Petals - multiple layers, 3/4 perspective
    float petalMask = 0.0;
    vec3 petalColor = vec3(0.0);
    
    // Inner petals (more upright, smaller)
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float baseAngle = fi * 0.785 + 0.4; // 8 petals
      
      // Petal opens outward based on openAmount
      float petalTilt = (1.0 - openAmount) * 0.8; // More closed = more upright
      float petalLen = 0.5 + fi * 0.02;
      
      // Petal tip position
      float tipX = sin(baseAngle) * petalLen * openAmount * 0.7;
      float tipY = cos(baseAngle) * 0.3 + (1.0 - openAmount) * 0.4;
      tipY *= 0.8; // 3/4 perspective
      
      vec2 petalTip = vec2(tipX, tipY + 0.1);
      vec2 petalBase = vec2(0.0, 0.0);
      
      // Petal shape - curved from base to tip
      vec2 toTip = petalTip - petalBase;
      float petalAxis = length(toTip);
      vec2 petalDir = toTip / petalAxis;
      
      // Project point onto petal axis
      vec2 rel = lp - petalBase;
      float along = dot(rel, petalDir);
      float perp = abs(dot(rel, vec2(-petalDir.y, petalDir.x)));
      
      // Petal width varies along length (wider in middle)
      float widthAtPos = 0.12 * sin(along / petalAxis * 3.14159) * openAmount;
      widthAtPos *= smoothstep(0.0, 0.1, along);
      
      float inPetal = smoothstep(widthAtPos + 0.02, widthAtPos, perp);
      inPetal *= step(0.0, along) * step(along, petalAxis);
      
      // Petal color gradient
      float colorT = along / petalAxis;
      vec3 pCol = mix(vec3(1.0, 0.85, 0.88), vec3(1.0, 0.5, 0.65), colorT * 0.6);
      pCol = mix(pCol, vec3(1.0, 0.4, 0.55), colorT * colorT);
      
      // Darker at edges
      float edgeDark = smoothstep(widthAtPos * 0.3, widthAtPos, perp);
      pCol *= 1.0 - edgeDark * 0.15;
      
      // Vein
      float vein = smoothstep(0.008, 0.0, perp) * smoothstep(0.0, 0.3, along);
      pCol = mix(pCol, vec3(1.0, 0.7, 0.75), vein * 0.3);
      
      if (inPetal > petalMask) {
        petalMask = inPetal;
        petalColor = pCol;
      }
    }
    
    // Outer petals (more open, larger, behind)
    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float baseAngle = fi * 0.785 + 0.0; // Offset from inner
      
      float petalLen = 0.7;
      float tipX = sin(baseAngle) * petalLen * (0.5 + openAmount * 0.5);
      float tipY = cos(baseAngle) * 0.25 - 0.1 + (1.0 - openAmount) * 0.2;
      tipY *= 0.7;
      
      vec2 petalTip = vec2(tipX, tipY);
      vec2 petalBase = vec2(sin(baseAngle) * 0.1, 0.05);
      
      vec2 toTip = petalTip - petalBase;
      float petalAxis = length(toTip);
      vec2 petalDir = toTip / max(petalAxis, 0.001);
      
      vec2 rel = lp - petalBase;
      float along = dot(rel, petalDir);
      float perp = abs(dot(rel, vec2(-petalDir.y, petalDir.x)));
      
      float widthAtPos = 0.14 * sin(along / petalAxis * 3.14159) * (0.6 + openAmount * 0.4);
      widthAtPos *= smoothstep(0.0, 0.15, along);
      
      float inPetal = smoothstep(widthAtPos + 0.02, widthAtPos, perp);
      inPetal *= step(0.0, along) * step(along, petalAxis);
      inPetal *= 0.85; // Behind inner petals
      
      vec3 pCol = mix(vec3(1.0, 0.75, 0.8), vec3(0.95, 0.45, 0.6), along / petalAxis);
      
      if (inPetal > petalMask * 0.5 && petalMask < 0.5) {
        petalMask = max(petalMask, inPetal);
        petalColor = mix(petalColor, pCol, inPetal);
      }
    }
    
    // Combine
    col.rgb = mix(col.rgb, petalColor, petalMask);
    col.rgb = mix(col.rgb, podCol, pod * openAmount);
    col.a = max(glow, max(petalMask, pod * openAmount));
    
    // Highlight
    vec2 hlPos = vec2(-0.15, -0.2) * radius;
    float hl = smoothstep(radius * 0.4, 0.0, length(p - hlPos));
    col.rgb += vec3(1.0, 0.95, 0.95) * hl * 0.25 * petalMask;
    
    gl_FragColor = col;
  }
