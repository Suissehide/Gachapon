// Décor de la coque basse, un motif par capsule (KIND), dessiné en espace
// objet sur la sphère unité : aucune couture d'UV, et le même matériau sert
// aux mini-capsules des machines comme à la grande capsule d'ouverture.
//   0 classique · 1 feu · 2 eau · 3 nature · 4 terre · 5 constellation
uniform vec3 uTint;
uniform vec3 uHeatColor;
uniform float uHeat;
uniform float uPatternTime;
varying vec3 vShell;

float shHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float shNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(shHash(i), shHash(i + vec3(1, 0, 0)), f.x),
        mix(shHash(i + vec3(0, 1, 0)), shHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(shHash(i + vec3(0, 0, 1)), shHash(i + vec3(1, 0, 1)), f.x),
        mix(shHash(i + vec3(0, 1, 1)), shHash(i + vec3(1)), f.x), f.y),
    f.z);
}

// Distance au bord de cellule (Voronoï 3D) : fissures entre les pierres.
vec2 shCells(vec3 p) {
  vec3 b = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    vec3 c = b + g;
    vec3 o = vec3(shHash(c), shHash(c + 7.1), shHash(c + 13.7));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = shHash(c + 3.3); }
    else if (d < d2) { d2 = d; }
  }
  return vec2(d2 - d1, id);
}

// Renvoie la couleur (rgb) et la part du motif qui s'embrase à la charge (a).
vec4 shellPattern(vec3 p) {
  float h = clamp(p.y + 1.0, 0.0, 1.0); // 0 au pôle bas, 1 au joint
  float ang = atan(p.x, p.z);
  vec3 col = uTint;
  float hot = 0.0;

#if KIND == 0
  // Deux filets crème sous le joint
  float band = smoothstep(0.012, 0.0, abs(h - 0.74) - 0.05)
             + smoothstep(0.012, 0.0, abs(h - 0.61) - 0.014);
  band = min(band, 1.0);
  col = mix(uTint, vec3(1.0, 0.95, 0.86), band);
  hot = band;
#elif KIND == 1
  // Langues de feu en aplats, du jaune au rouge sombre
  vec3 q = vec3(p.x * 2.6, h * 1.6 - uPatternTime * 0.55, p.z * 2.6);
  float n = shNoise(q) * 0.65 + shNoise(q * 2.1) * 0.35;
  float f = h + (n - 0.5) * 0.75;
  col = mix(uTint * vec3(0.55, 0.28, 0.3), uTint, smoothstep(0.98, 0.93, f));
  col = mix(col, vec3(1.0, 0.42, 0.06), smoothstep(0.76, 0.72, f));
  col = mix(col, vec3(1.0, 0.78, 0.2), smoothstep(0.55, 0.51, f));
  hot = smoothstep(0.8, 0.45, f);
#elif KIND == 2
  // Deux houles superposées et leur liseré d'écume
  float w1 = 0.72 + 0.055 * sin(ang * 5.0 + uPatternTime * 1.4);
  float w2 = 0.5 + 0.06 * sin(ang * 4.0 - uPatternTime * 1.1 + 1.0);
  col = mix(uTint, vec3(0.45, 0.8, 1.0), 0.45);
  col = mix(col, uTint, smoothstep(w1 + 0.006, w1 - 0.006, h));
  col = mix(col, uTint * 0.55, smoothstep(w2 + 0.006, w2 - 0.006, h));
  float foam = smoothstep(0.02, 0.008, abs(h - w1)) + smoothstep(0.016, 0.006, abs(h - w2)) * 0.6;
  col = mix(col, vec3(0.94, 0.99, 1.0), min(foam, 1.0));
  hot = min(foam, 1.0);
#elif KIND == 3
  // Deux rangs de feuilles qui montent du pôle, nervure claire
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float a = fract(ang * 6.0 / 6.2831853 + 0.5 * fk) - 0.5;
    float tip = 0.92 - 0.24 * fk;
    float leaf = tip - pow(abs(a) * 2.0, 1.7) * 0.52;
    float inside = smoothstep(leaf + 0.01, leaf - 0.01, h);
    float edge = smoothstep(0.045, 0.015, abs(h - leaf));
    vec3 green = mix(uTint * 1.25, vec3(0.62, 0.85, 0.32), 0.3 + 0.35 * fk);
    if (k == 0) col = uTint * 0.5;
    col = mix(col, green * mix(0.75, 1.1, h / tip), inside);
    col = mix(col, vec3(0.86, 0.97, 0.6), edge * 0.8);
    float rib = smoothstep(0.035, 0.012, abs(a)) * inside * smoothstep(tip, tip - 0.2, h);
    col = mix(col, vec3(0.86, 0.97, 0.6), rib * 0.8);
    hot = max(hot * (1.0 - inside), max(edge, rib));
  }
#elif KIND == 4
  // Pierres taillées, veine d'or dans les fissures
  vec2 c = shCells(p * 2.7 + 4.0);
  float crack = smoothstep(0.11, 0.04, c.x);
  col = uTint * mix(0.65, 1.25, c.y);
  col *= 0.88 + 0.24 * shNoise(p * 16.0);
  col = mix(col, vec3(0.24, 0.13, 0.05), crack);
  hot = crack;
#else
  // Nuit turquoise piquée d'étoiles
  col = mix(uTint * 0.22, uTint * 0.85, smoothstep(0.1, 1.0, h));
  col += uTint * 0.45 * smoothstep(0.45, 0.8, shNoise(p * 2.6 + uPatternTime * 0.12));
  // Une étoile à quatre branches possible par case (angle, hauteur)
  vec2 g = vec2(ang * 11.0 / 6.2831853 + 5.5, h * 4.2);
  vec3 cell = vec3(floor(g), 2.0);
  float r = shHash(cell);
  vec2 q = abs(fract(g) - 0.35 - 0.3 * vec2(shHash(cell + 1.7), shHash(cell + 5.3)));
  q.x *= 2.4 * sqrt(max(0.0, 1.0 - p.y * p.y));
  float arm = q.x * q.y * 45.0 + length(q) * 2.6;
  float star = r > 0.35 ? smoothstep(1.0, 0.65, arm / (0.5 + 0.6 * r)) : 0.0;
  star *= 0.6 + 0.4 * sin(uPatternTime * 3.0 + r * 60.0);
  col = mix(col, vec3(0.93, 1.0, 0.98), star);
  hot = star;
#endif
  return vec4(col, hot);
}
