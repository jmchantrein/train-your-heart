  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  
  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    vec2 orbCenter = u_orbPos / u_resolution.xy;
    vec2 p = uv - orbCenter;
    float aspect = u_resolution.x / u_resolution.y;
    p.x *= aspect;
    
    float dist = length(p);
    float radius = u_orbSize / u_resolution.y;
    
    vec4 col = vec4(0.0);
    
    // Underwater caustic glow
    float glow = exp(-dist / (radius * 3.5)) * 0.4;
    float causticGlow = noise(p * 15.0 + u_time * 0.5) * 0.3 + 0.7;
    col.rgb += vec3(0.1, 0.4, 0.7) * glow * causticGlow;
    
    if (dist < radius) {
      // 3D water sphere - calculate depth
      float z = sqrt(radius * radius - dist * dist);
      vec3 normal = normalize(vec3(p, z));
      
      // Animated surface ripples affecting normal
      float ripple = sin(dist * 30.0 - u_time * 3.0) * 0.02;
      ripple += sin(dist * 50.0 - u_time * 4.5) * 0.01;
      normal.xy += ripple;
      normal = normalize(normal);
      
      // Light from top-left
      vec3 lightDir = normalize(vec3(-0.4, 0.5, 1.0));
      float diffuse = max(0.0, dot(normal, lightDir));
      
      // Fresnel - water is more reflective at edges
      float fresnel = pow(1.0 - abs(dot(normal, vec3(0.0, 0.0, 1.0))), 4.0);
      
      // Refraction - distort what's "behind" the sphere
      vec2 refractOffset = normal.xy * 0.1;
      
      // Internal caustics
      float caustic1 = noise((p + refractOffset) * 20.0 + vec2(u_time * 0.5, 0.0));
      float caustic2 = noise((p - refractOffset) * 25.0 + vec2(0.0, u_time * 0.6));
      float caustics = pow(caustic1 * caustic2, 2.0) * 2.0;
      
      // Water color - deeper blue at center, lighter at edges
      vec3 deepWater = vec3(0.02, 0.15, 0.4);
      vec3 shallowWater = vec3(0.2, 0.5, 0.7);
      vec3 waterCol = mix(shallowWater, deepWater, z / radius);
      
      // Add lighting
      waterCol += vec3(0.6, 0.8, 1.0) * diffuse * 0.4;
      waterCol += vec3(0.3, 0.6, 0.8) * caustics * 0.3;
      waterCol += vec3(0.8, 0.95, 1.0) * fresnel * 0.5;
      
      // Main specular highlight
      vec2 hlPos = vec2(-0.25, 0.28) * radius;
      float hl = smoothstep(radius * 0.3, 0.0, length(p - hlPos));
      waterCol += vec3(1.0) * hl * 0.85;
      
      // Secondary smaller highlight
      vec2 hl2Pos = vec2(-0.15, 0.4) * radius;
      float hl2 = smoothstep(radius * 0.15, 0.0, length(p - hl2Pos));
      waterCol += vec3(1.0) * hl2 * 0.5;
      
      // Edge rim light
      float rim = smoothstep(radius * 0.7, radius, dist);
      waterCol += vec3(0.5, 0.8, 1.0) * rim * 0.3;
      
      // Bord adouci sur un pixel et demi
      col = mix(col, vec4(waterCol, 0.92), smoothstep(radius, radius - 1.5 / u_resolution.y, dist));
    }
    
    gl_FragColor = col;
  }
