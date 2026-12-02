  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  
  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec2 orbCenter = u_orbPos / u_resolution.xy;
    vec2 p = uv - orbCenter;
    float aspect = u_resolution.x / u_resolution.y;
    p.x *= aspect;
    
    float dist = length(p);
    float radius = u_orbSize / u_resolution.y;
    
    vec4 col = vec4(0.0);
    
    // Soft prismatic glow
    float glow = exp(-dist / (radius * 3.0)) * 0.35;
    float hueShift = u_time * 0.15;
    vec3 prismGlow = 0.5 + 0.5 * cos(6.28 * (dist * 3.0 - hueShift + vec3(0.0, 0.33, 0.67)));
    col.rgb += prismGlow * glow * 0.8;
    
    if (dist < radius) {
      // 3D sphere simulation
      float z = sqrt(max(0.0, radius * radius - dist * dist));
      vec3 normal = normalize(vec3(p, z));
      
      // Light direction (top-left)
      vec3 lightDir = normalize(vec3(-0.5, 0.5, 1.0));
      float diffuse = max(0.0, dot(normal, lightDir));
      
      // Fresnel effect for glass-like edge
      float fresnel = pow(1.0 - abs(dot(normal, vec3(0.0, 0.0, 1.0))), 3.0);
      
      // Internal refraction colors
      float internalAngle = atan(normal.y, normal.x) + u_time * 0.3;
      vec3 refractColor = 0.6 + 0.4 * cos(6.28 * (internalAngle / 6.28 + vec3(0.0, 0.33, 0.67)));
      
      // Diamond sparkles
      float sparkleAngle = atan(p.y, p.x);
      float sparkle = pow(abs(sin(sparkleAngle * 6.0 + u_time * 2.0)), 20.0);
      sparkle *= smoothstep(radius * 0.3, radius * 0.8, dist);
      
      // Combine
      vec3 crystalCol = refractColor * 0.4;
      crystalCol += vec3(0.9, 0.95, 1.0) * diffuse * 0.5;
      crystalCol += vec3(1.0) * fresnel * 0.6;
      crystalCol += vec3(1.0) * sparkle * 0.8;
      
      // Highlight
      vec2 hlPos = vec2(-0.3, 0.3) * radius;
      float hl = smoothstep(radius * 0.35, 0.0, length(p - hlPos));
      crystalCol += vec3(1.0) * hl * 0.9;
      
      // Bord adouci sur un pixel et demi
      col = mix(col, vec4(crystalCol, 1.0), smoothstep(radius, radius - 1.5 / u_resolution.y, dist));
    }
    
    gl_FragColor = col;
  }
