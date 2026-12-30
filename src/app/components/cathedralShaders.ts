// Every surface in the nave shares one shader, so sound can bend all of it at once.
const COMMON = /* glsl */`
uniform float uTime, uLit, uOpen, uWater;
uniform vec3 uPulse; // age of each bell's strike in seconds

float caustic(vec2 uv) {
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.;
  vec2 i = p;
  float c = 1.;
  for (int n = 0; n < 4; n++) {
    float t = uTime * .55 * (1. - 3.5 / float(n + 1));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + t) / .005), p.y / (cos(i.y + t) / .005)));
  }
  c = 1.17 - pow(c / 4., 1.4);
  return min(1.6, pow(abs(c), 8.));
}
float ring(float d, float age) {
  float x = (d - age * 17.) * .42;
  return exp(-x * x) * exp(-age * .55) * step(0., age) * step(age, 8.);
}
float rings(float d) { return ring(d, uPulse.x) + ring(d, uPulse.y) + ring(d, uPulse.z); }
`;
// Screen-space derivatives are only available in fragment shaders.
const PIXEL = /* glsl */`
${COMMON}
float check(vec2 p) {
  vec2 w = fwidth(p) + .001;
  vec2 i = 2. * (abs(fract((p - .5 * w) * .5) - .5) - abs(fract((p + .5 * w) * .5) - .5)) / w;
  return .5 - .5 * i.x * i.y;
}
float fade(float hi, float lo, float x) { return 1. - smoothstep(lo, hi, x); }
float span(float y, float a, float b) { float w = max(.0001,fwidth(y)); return smoothstep(a - w, a + w, y) * fade(b + w, b - w, y); }
vec3 tiles(float c) { return mix(vec3(.055, .045, .23), vec3(.9, .9, 1.), c); }
vec3 fog(vec3 c, vec3 w) {
  float d = max(0., 9. - w.z);
  vec3 far = mix(vec3(.05, .2, .8), vec3(.42, .67, 1.), smoothstep(-3., 13., w.y) * .55 + uLit * .2);
  return mix(c, far, (1. - exp(-d * .021)) * .86);
}
`;

export const VERT = /* glsl */`
${COMMON}
uniform float uSway, uBend, uWave;
varying vec3 vW, vN;
varying vec2 vUv;
varying float vGlow;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  vec3 p = position;
  // A plucked string; only strings set uWave.
  p.y += uWave * sin(uv.x * 3.14159) * sin(uv.x * 3.14159 * (3. + uWave * 14.) + uTime * 9.);
  vec4 w = m * vec4(p, 1.);
  vec3 n = normalize(mat3(m) * normal);
  float g = rings(8. - w.z) * uBend;
  w.x += g * .85 * sin(w.y * 1.5 + uTime * 7.);
  w.y += g * .3 * sin(w.x * 1.7 + w.z);
  w.x += uSway * uBend * .42 * sin(w.y * .75 + w.z * .33 + uTime * 1.5) * smoothstep(-4., 5., w.y);
  vGlow = g;
  vW = w.xyz;
  vN = n;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FRAG = /* glsl */`
${PIXEL}
uniform float uHi;
varying vec3 vW, vN;
varying vec2 vUv;
varying float vGlow;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y);
}
// The old raytracer's room: a cloudy sky above, an endless checkerboard below.
vec3 room(vec3 r) {
  if (r.y < 0.) {
    vec2 f = r.xz / (-r.y + .03) * 1.3;
    vec3 c = tiles(check(f + vec2(0., uTime * .12)));
    return mix(vec3(.12, .5, .92), c, exp(-length(f) * .11));
  }
  vec2 s = r.xz / (r.y + .28) * 2.1 + uTime * .025;
  float cloud = noise(s) * .55 + noise(s * 2.3) * .3 + noise(s * 5.) * .15;
  vec3 c = mix(vec3(.72, .88, 1.), vec3(.05, .16, .78), pow(r.y, .5));
  c = mix(c, vec3(1.), smoothstep(.53, .67, cloud) * .92);
  return c + vec3(1., .3, .75) * exp(-abs(r.y - .06) * 26.) * .5;
}
float lancet(vec2 p, float w, float top) { // signed distance to a pointed window
  vec2 q = vec2(abs(p.x), p.y - top);
  float side = q.y < 0. ? q.x - w : length(vec2(q.x + w * .8, q.y)) - w * 1.8;
  return max(side, -p.y);
}
vec3 stone(vec3 n, vec3 v) {
  float light = .5 + .5 * dot(n, normalize(vec3(-.35, .5, .55)));
  vec3 c = mix(vec3(.055, .07, .43), vec3(.86, .9, 1.), light * light);
  c = mix(c, vec3(.75, .32, .9), pow(1. - abs(dot(n, v)), 3.) * .55);
  vec2 uv = vec2(vW.z + vW.x * .45, vW.y * .8 + vW.x * .35) * .13;
  float k = caustic(uv);
  c += vec3(.35, .75, 1.) * k * (.5 + .35 * uLit);
  return c * mix(.62, 1., smoothstep(-4., 7., vW.y));
}
void main() {
  vec3 v = normalize(cameraPosition - vW);
  vec3 n = normalize(vN);
  if (dot(n, v) < 0.) n = -n;
  float rim = pow(1. - max(0., dot(n, v)), 3.);
  vec3 c;
  float a = 1.;
  #if MODE == 0 // columns: pale stone, checker collars, gold rings
    c = stone(n, v);
    float y = vW.y;
    float collar = span(y, 5.2, 6.) + span(y, .55, 1.35) + span(y, -9., -2.2);
    c = mix(c, tiles(check(vec2(vUv.x * 16., y * 2.5))) * (.72 + .45 * dot(n, vec3(0., 0., 1.))), min(1., collar) * .95);
    float gold = span(y, 5., 5.2) + span(y, 6., 6.2) + span(y, 1.35, 1.55);
    c = mix(c, mix(vec3(.45, .2, .12), vec3(1., .87, .5), smoothstep(.2, .95, n.z * .6 + n.y * .3 + .35)), min(gold, 1.));
  #elif MODE == 1 // chrome
    c = room(reflect(-v, n));
    c = mix(c, vec3(.75, .62, 1.), rim * .7) * mix(vec3(.88, .93, 1.), vec3(1.), rim);
    c += pow(max(0., dot(reflect(-v, n), normalize(vec3(-.5, .8, .6)))), 60.) * 1.3;
    #ifdef TINT
      c = mix(c, c * vec3(.95, .62, 1.05) + vec3(.16, .04, .22), .7);
    #endif
    c = mix(c, vec3(1., .25, .64), uHi * (.5 + .5 * rim));
  #elif MODE == 2 // pearl
    vec3 r = room(reflect(-v, n));
    float l = .5 + .5 * dot(n, normalize(vec3(-.4, .8, .5)));
    c = mix(vec3(.5, .02, .34), vec3(1., .3, .6), l) + r * (.16 + rim * .5);
    c += pow(max(0., dot(reflect(-v, n), normalize(vec3(-.5, .8, .6)))), 40.) + uHi * vec3(.5, .3, .35);
  #elif MODE == 3 // aisle wall
    vec2 q = vec2(mod(vW.z + 2., 5.) - 2.5, vW.y - .9);
    float d = lancet(q, 1.25, 5.4);
    c = stone(n, v) * .62;
    float lead = min(abs(fract((q.x + q.y) * 1.1) - .5), abs(fract((q.x - q.y) * 1.1) - .5));
    float pane = hash(floor(vec2((q.x + q.y) * 1.1 + .5, (q.x - q.y) * 1.1 + .5)) + floor((vW.z + 2.) / 5.) * 7.);
    vec3 glass = pane < .3 ? vec3(1., .4, .74) : pane < .62 ? vec3(.3, .92, 1.) : pane < .85 ? vec3(.88, .95, 1.) : vec3(.5, .4, 1.);
    glass *= .75 + .4 * smoothstep(0., 7., q.y) + .3 * noise(q * 2. + uTime * .2);
    glass = mix(vec3(.05, .06, .3), glass, smoothstep(.03, .08, lead));
    c = mix(c, glass, fade(.02, -.04, d));
    c = mix(c, vec3(.95, .86, .72), fade(.09, .04, abs(d - .1)));
    c += vec3(.3, .55, 1.) * exp(-max(d, 0.) * 1.7) * .28;
  #elif MODE == 4 // the rose, which is also an iris
    vec2 q = (vW.xy - vec2(0., 7.2)) / 5.2;
    float r = length(q), an = atan(q.y, q.x);
    c = stone(n, v) * .8;
    float px = max(.0001, fwidth(r) * 1.2);
    float seg = an / 6.28318 * 16.;
    float cell = abs(fract(seg) - .5) * 2.;
    float id = floor(seg);
    float petal = smoothstep(.0, .06, (1. - cell) * r - .035) * smoothstep(.27, .3, r) * fade(.7, .67, r + cell * cell * .13);
    float bead = 1. - smoothstep(.07, .085, length(vec2(r - .81, (fract(seg + .5) - .5) * r * .39)));
    vec3 gl = mix(vec3(1., .33, .7), vec3(.3, .87, 1.), mod(id, 2.));
    gl = mix(gl, vec3(1., .95, .9), fade(.75, .25, r) * .65);
    vec3 rose = vec3(.06, .055, .32);
    rose = mix(rose, gl * (1. + .25 * sin(uTime + id * 2.)), petal);
    rose = mix(rose, vec3(.96, .95, 1.), bead);
    rose = mix(rose, vec3(1., .82, .5), fade(.025, .01, abs(r - .96)) + fade(.02, .008, abs(r - .255)));
    rose = mix(rose, mix(vec3(1., .5, .82), vec3(.1, .05, .4), smoothstep(.06, .23, r)), fade(.24, .23, r));
    c = mix(c, rose * (.85 + .4 * uLit), fade(1. + px, 1. - px, r));
    float o = uOpen * 1.05;
    float hole = fade(o + .015, o - .015, r) * step(.001, o);
    c = mix(c, vec3(1., .96, .87), hole);
    a = 1. - hole;
    c += vec3(1., .5, .75) * exp(-abs(r - o) * 14.) * smoothstep(0., .2, o);
    c += vec3(.55, .75, 1.) * exp(-max(0., r - .9) * 2.2) * (.22 + .3 * uLit);
  #elif MODE == 5 // checkered slabs
    vec2 q = abs(n.y) > .5 ? vW.xz : abs(n.x) > .5 ? vW.zy : vW.xy;
    c = tiles(check(q * 1.75)) * (.72 + .33 * abs(n.y));
    c = mix(c, room(reflect(-v, n)), .16 + rim * .4);
    c += vec3(.35, .75, 1.) * caustic(vW.xz * .14) * .35;
    a = 1. - uHi;
  #elif MODE == 6 // light falling out of the rose
    a = pow(abs(dot(n, v)), 1.6) * .22 * uLit * (.55 + .45 * noise(vec2(atan(vW.y - 6., vW.x) * 5., uTime * .2)));
    a *= fade(12., -8., vW.z);
    gl_FragColor = vec4(vec3(.65, .85, 1.) * a, a);
    return;
  #elif MODE == 7 // clock face
    float r = vUv.x;
    c = mix(tiles(check(vec2(vUv.y * 24., r * 2.))), room(reflect(-v, n)), .18);
  #endif
  // Unfocused stairs are mostly holes.
  #if MODE == 5
    if (hash(floor(gl_FragCoord.xy / 2.)) > a) discard;
  #endif
  c += vGlow * mix(vec3(.35, .8, 1.), vec3(1., .4, .8), .5 + .5 * sin(vW.y)) * .75;
  #ifdef FOG
    #if MODE == 4
      c = mix(c, fog(c, vW), a); // daylight outside the window stays clean
    #else
      c = fog(c, vW);
    #endif
  #endif
  c += (hash(gl_FragCoord.xy) - .5) / 90.;
  gl_FragColor = vec4(c, 1.);
}`;

export const WATER = {
  name: 'CathedralWater',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vP; varying vec3 vW;
    void main() {
      vP = textureMatrix * vec4(position, 1.);
      vW = (modelMatrix * vec4(position, 1.)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`,
  fragmentShader: /* glsl */`
    ${PIXEL}
    uniform sampler2D tDiffuse;
    uniform float uSway, uWake;
    varying vec4 vP; varying vec3 vW;
    void main() {
      vec2 p = vW.xz;
      vec2 s = vec2(sin(p.y * 1.9 + p.x * .7 + uTime * 1.1) + .6 * sin(p.y * 4.7 - p.x * 1.9 - uTime * 1.9),
                    cos(p.x * 1.6 - p.y * .8 + uTime * .9) + .6 * cos(p.x * 4.1 + p.y * 2.3 + uTime * 1.6));
      float d = 8. - vW.z;
      float g = rings(length(vec2(vW.x * .6, d)));
      s += g * 5. * vec2(sin(d * 4. - uTime * 8.), cos(d * 4. - uTime * 8.));
      s *= .75 + uSway * 1.3 + uWake * 1.5;
      vec3 v = normalize(cameraPosition - vW);
      vec4 q = vP; q.xy += s * .0065 * q.w;
      vec3 sky = texture2DProj(tDiffuse, q).rgb;
      // The drowned floor, found by following the bent ray down to it.
      float depth = max(0., uWater + 3.4);
      vec2 f = p - v.xz / max(.16, v.y) * depth * .72 + s * .05 * min(depth, 1.5);
      vec3 floorC = tiles(check(f * .8));
      floorC += vec3(.4, .85, 1.) * caustic(f * .16) * .8;
      vec3 deep = mix(vec3(.02, .16, .62), vec3(.05, .48, .85), smoothstep(-32., 10., vW.z));
      floorC = mix(deep, floorC, exp(-depth * .3 / max(.42, v.y)) + (depth < .02 ? 1. : 0.));
      float fr = mix(.3, .95, pow(1. - max(0., v.y), 2.2));
      vec3 n = normalize(vec3(s.x * .07, 1., s.y * .07));
      vec3 c = mix(floorC, sky, fr);
      c += pow(max(0., dot(reflect(-v, n), normalize(vec3(0., .16, -1.)))), 190.) * vec3(1., .8, .95) * (.35 + uLit * .55);
      c += g * vec3(.5, .9, 1.) * .55;
      gl_FragColor = vec4(fog(c, vW), 1.);
    }`,
};
