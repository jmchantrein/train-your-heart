  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  uniform vec3 u_orbColor;
  
  void main() {
    // Unités = hauteur d'écran sur les deux axes → orbe rond quel que soit le format (portrait/paysage)
    vec2 uv = gl_FragCoord.xy / u_resolution.y;
    vec2 orbCenter = u_orbPos / u_resolution.y;
    float dist = length(uv - orbCenter);
    float radius = u_orbSize / u_resolution.y;
    
    vec4 col = vec4(0.0);
    
    // Use custom color or default violet
    vec3 baseColor = u_orbColor.r > 0.01 || u_orbColor.g > 0.01 || u_orbColor.b > 0.01 ? u_orbColor : vec3(0.545, 0.361, 0.965);
    
    // Outer glow
    float glow = exp(-dist / (radius * 4.0)) * 0.5;
    col += vec4(baseColor, 1.0) * glow;
    
    // Main orb
    if (dist < radius) {
      float t = dist / radius;
      vec3 orbCol = mix(vec3(1.0), baseColor, t * t);
      float alpha = smoothstep(radius, radius * 0.8, dist);
      col = vec4(orbCol, 1.0);
      
      // Highlight
      vec2 highlightPos = orbCenter + vec2(-0.3, -0.3) * radius;
      float highlightDist = length(uv - highlightPos);
      float highlight = smoothstep(radius * 0.35, 0.0, highlightDist);
      col.rgb += vec3(1.0) * highlight * 0.8;
    }
    
    gl_FragColor = col;
  }
