  vec3 palette(float t, float phase) {
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.0 + sin(phase * 0.1) * 0.15, 0.33, 0.67);
    return a + b * cos(6.28318 * (c * t + d));
  }
  
  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / min(u_resolution.x, u_resolution.y);
    float t = u_time * u_speed;
    
    // Ping-pong zoom for seamless loop
    // Goes forward then backward = perfect continuity
    float cycleDuration = 60.0; // 60 seconds per full cycle
    float cyclePos = mod(t, cycleDuration) / cycleDuration; // 0 to 1
    
    // Ping-pong: 0->1->0 smoothly using sine
    float pingPong = 0.5 - 0.5 * cos(cyclePos * 6.28318);
    
    // Smooth easing for more natural feel
    pingPong = pingPong * pingPong * (3.0 - 2.0 * pingPong);
    
    // Zoom range: from 1x to ~4000x and back
    float zoomPower = pingPong * 12.0;
    float zoom = pow(2.0, zoomPower);
    
    // Fixed target point - Seahorse Valley (known beautiful area)
    vec2 target = vec2(-0.743643887037151, 0.131825904205330);
    
    // Very subtle drift synchronized with the cycle for organic feel
    float drift = sin(cyclePos * 6.28318) * 0.00001;
    target += vec2(drift, drift * 0.7);
    
    // Transform coordinates
    vec2 c = target + uv / zoom;
    
    // Subtle synchronized rotation (also ping-pongs)
    float rotAngle = sin(cyclePos * 6.28318) * 0.15;
    mat2 rot = mat2(cos(rotAngle), -sin(rotAngle), sin(rotAngle), cos(rotAngle));
    c = target + rot * (c - target);
    
    // Mandelbrot iteration
    vec2 z = vec2(0.0);
    float iter = 0.0;
    float maxIter = 100.0;
    
    for (float i = 0.0; i < 100.0; i++) {
      if (dot(z, z) > 256.0) break;
      z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
      iter = i;
    }
    
    // Smooth iteration count
    float smoothIter = iter;
    if (iter < maxIter - 1.0) {
      float log_zn = log(dot(z, z)) / 2.0;
      float nu = log(log_zn / log(2.0)) / log(2.0);
      smoothIter = iter + 1.0 - nu;
    }
    
    // Color - shifts slowly with time
    float colorIndex = smoothIter / 35.0 + t * 0.015;
    vec3 col = palette(colorIndex, t);
    
    // Inside the set = deep dark with subtle glow
    if (iter >= maxIter - 1.0) {
      col = vec3(0.0, 0.0, 0.02);
      float internalGlow = exp(-length(z) * 0.1);
      col += vec3(0.1, 0.05, 0.15) * internalGlow * 0.3;
    }
    
    // Edge glow
    float edgeDist = smoothIter / maxIter;
    float edgeGlow = pow(1.0 - edgeDist, 3.0) * 0.4;
    col += vec3(0.25, 0.15, 0.35) * edgeGlow;
    
    // Subtle brightness variation
    col *= 0.9 + 0.1 * sin(smoothIter * 0.5 + t * 0.5);
    
    // Vignette
    vec2 vigUv = gl_FragCoord.xy / u_resolution.xy;
    col *= 1.0 - dot(vigUv - 0.5, vigUv - 0.5) * 0.5;
    
    gl_FragColor = vec4(col, 1.0);
  }
