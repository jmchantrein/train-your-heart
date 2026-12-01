  precision highp float;
  uniform vec2 u_orbPos;
  uniform float u_orbSize;
  uniform vec3 u_orbColor;
  uniform float u_breath; // -1 (poumons vides) … 1 (pleins)

  // Sphère de lumière : cœur clair, volume éclairé d'en haut à gauche, liseré et couronne lumineuse.
  // Elle gonfle légèrement à l'inspiration. Sortie en alpha prémultiplié.
  void main() {
    vec2 p = (gl_FragCoord.xy - u_orbPos) / u_orbSize; // unités = rayon de l'orbe, y vers le haut
    float fill = u_breath * 0.5 + 0.5;
    float R = 1.0 + 0.1 * fill;
    float d = length(p);
    vec3 base = dot(u_orbColor, vec3(1.0)) > 0.03 ? u_orbColor : vec3(0.545, 0.361, 0.965);
    vec3 pale = mix(base, vec3(1.0), 0.55);

    // Couronne : un éclat serré contre l'orbe, puis une lueur large et douce
    float glow = (exp(-max(d - R, 0.0) / 0.45) * 0.6 + exp(-d / 2.4) * 0.24) * (0.75 + 0.25 * fill);
    vec4 col = vec4(mix(base, pale, 0.3) * glow, glow);

    // Sphère
    float z = sqrt(max(0.0, 1.0 - (d * d) / (R * R)));
    vec3 n = vec3(p / R, z);
    vec3 light = normalize(vec3(-0.45, 0.6, 0.65));
    float diffuse = max(dot(n, light), 0.0);
    vec3 orb = base * (0.5 + 0.5 * diffuse);
    orb = mix(orb, mix(pale, vec3(1.0), 0.4), pow(z, 2.0) * 0.6);                // lumière intérieure
    orb += pale * pow(1.0 - z, 3.0) * 0.6;                                       // liseré
    orb += vec3(1.0) * pow(max(dot(reflect(-light, n), vec3(0.0, 0.0, 1.0)), 0.0), 24.0) * 0.7; // reflet

    float px = 1.5 / u_orbSize; // bord adouci sur un pixel et demi
    gl_FragColor = mix(col, vec4(min(orb, 1.0), 1.0), smoothstep(R, R - px, d));
  }
