// Sol sous la capsule : ondes concentriques teintées rareté pendant la charge
// et onde de choc nette à chaque contact.
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
// Onde du dernier contact : progression 0..1 et force
uniform float uLand;
uniform float uLandPower;

varying vec2 vUv;

void main() {
  vec2 p = vUv - 0.5;
  float r = length(p) * 2.0;

  float wave = fract(r * 1.7 - uTime * 0.55);
  float ring = pow(max(0.0, 1.0 - abs(wave - 0.5) * 2.0), 7.0);
  float fade = smoothstep(1.0, 0.12, r);
  float glow = exp(-r * 2.8) * 0.7;

  float front = 0.14 + uLand * (0.3 + 0.45 * uLandPower);
  float dist = (r - front) * 42.0;
  float shock = exp(-dist * dist) * (1.0 - uLand) * uLandPower;
  shock *= step(0.001, uLand);

  float a = ((ring * 0.45 + glow) * uIntensity + shock * 1.3) * fade;
  gl_FragColor = vec4(uColor, 1.0) * a;
}
