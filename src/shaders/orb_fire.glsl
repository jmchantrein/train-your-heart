  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  uniform float u_breath;     // Position: -1 to 1
  uniform float u_direction;  // Movement: 1 = up, -1 = down
  
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    v += noise(p) * 0.5; p *= 2.0;
    v += noise(p) * 0.25; p *= 2.0;
    v += noise(p) * 0.125;
    return v;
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
    
    // At peaks (transitions): become fire sphere
    // Adjusted timing: transition happens closer to actual peak (0.88-0.98)
    float atPeak = smoothstep(0.88, 0.98, abs(u_breath));
    
    // Flame direction: opposite to movement (trails behind)
    // direction=1 (going up) → flame points down (flameDir=-1)
    // direction=-1 (going down) → flame points up (flameDir=1)
    float flameDir = -u_direction;
    
    // Fire glow
    float glow = exp(-dist / (radius * 2.5)) * 0.7;
    col.rgb += vec3(1.0, 0.35, 0.05) * glow;
    
    // Flame UV coordinates
    vec2 fireUV = p / radius;
    
    // Apply direction flip
    fireUV.y *= flameDir;
    
    // Make flame taller
    float flameHeight = 1.6;
    fireUV.y /= flameHeight;
    fireUV.y += 0.35;
    
    // Animated turbulence
    float t = u_time * 2.5;
    float turb = fbm(fireUV * 3.0 + vec2(0.0, -t * 1.5));
    turb += fbm(fireUV * 5.0 + vec2(0.0, -t * 2.0)) * 0.5;
    
    // Flame shape with hemispherical base
    float baseRadius = 0.55;
    vec2 baseCenter = vec2(0.0, 0.3);
    float baseDist = length(fireUV - baseCenter);
    float base = smoothstep(baseRadius, baseRadius - 0.15, baseDist);
    
    // Tapered flame body
    float flameWidth = 0.5 - fireUV.y * 0.35;
    flameWidth = max(flameWidth, 0.05);
    float flame = smoothstep(flameWidth + 0.1, flameWidth - 0.15, abs(fireUV.x) + turb * 0.2);
    flame *= smoothstep(1.3, 0.0, fireUV.y);
    flame *= smoothstep(-0.2, 0.2, fireUV.y);
    
    // Combine base and flame
    float fireShape = max(base * 0.9, flame);
    
    // At peaks: blend to sphere
    float sphere = smoothstep(1.1, 0.5, dist / radius);
    fireShape = mix(fireShape, sphere, atPeak);
    
    // Color gradient
    float intensity = fireShape * (1.0 - dist / radius * 0.3);
    vec3 fireCol = vec3(0.8, 0.1, 0.0);
    fireCol = mix(fireCol, vec3(1.0, 0.4, 0.0), intensity * 0.8);
    fireCol = mix(fireCol, vec3(1.0, 0.8, 0.2), intensity * intensity);
    fireCol = mix(fireCol, vec3(1.0, 1.0, 0.9), pow(intensity, 3.0));
    
    col.rgb += fireCol * fireShape * 1.5;
    col.a = max(glow, fireShape);
    
    // Hot core
    float core = smoothstep(radius * 0.4, 0.0, dist) * fireShape;
    col.rgb += vec3(1.0, 0.98, 0.9) * core * 0.4;
    
    gl_FragColor = col;
  }
