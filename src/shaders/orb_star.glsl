  precision highp float;
  uniform vec2 u_resolution;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform float u_time;
  
  void main() {
    // Unités = hauteur d'écran sur les deux axes → orbe rond quel que soit le format (portrait/paysage)
    vec2 uv = gl_FragCoord.xy / u_resolution.y;
    vec2 orbCenter = u_orbPos / u_resolution.y;
    float dist = length(uv - orbCenter);
    float radius = u_orbSize / u_resolution.y;
    
    vec4 col = vec4(0.0);
    
    // Star glow with rays
    vec2 p = uv - orbCenter;
    float angle = atan(p.y, p.x);
    float rays = cos(angle * 4.0) * 0.5 + 0.5;
    rays = pow(rays, 2.0);
    
    float glow = exp(-dist / (radius * 3.0)) * 0.5;
    glow += exp(-dist / (radius * 6.0)) * rays * 0.4;
    col.rgb += vec3(1.0, 0.9, 0.5) * glow;
    
    // Star shape
    float starPoints = 5.0;
    float starShape = cos(angle * starPoints + 1.57) * 0.4 + 0.6;
    starShape = pow(starShape, 0.5);
    float starRadius = radius * starShape;
    
    if (dist < starRadius) {
      float t = dist / starRadius;
      vec3 starCol = mix(vec3(1.0, 1.0, 0.9), vec3(1.0, 0.8, 0.2), t);
      
      // Twinkling
      float twinkle = sin(u_time * 5.0 + angle * 3.0) * 0.2 + 0.8;
      starCol *= twinkle;
      
      col = vec4(starCol, 1.0);
      
      // Bright center
      float center = smoothstep(starRadius * 0.4, 0.0, dist);
      col.rgb += vec3(1.0) * center * 0.5;
    }
    
    gl_FragColor = col;
  }
