// The camera frame is two heights wide. Displacements are fractions of its height,
// so portrait screens crop the landscape without changing the puzzle.
export const weatherFragment = /* glsl */ `
uniform sampler2D uTex, uNight;
uniform vec3 uStrips;
uniform vec3 uTear, uSplash;
uniform vec2 uRes, uPulse;
uniform float uT, uAspect, uDrag, uReveal, uS;
uniform bool uStill;
varying vec2 vUv;

float hash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * .1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
vec2 coords(vec2 p) {
  vec2 q = vec2(.5 + p.x * .5, 1. - p.y);
  return 1. - abs(mod(q, 2.) - 1.);
}
vec3 world(vec2 p, float night) {
  return mix(texture2D(uTex, coords(p)).rgb, texture2D(uNight, coords(p)).rgb, night);
}
void main() {
  vec2 p = vec2((vUv.x - .5) * min(2., uAspect), 1. - vUv.y);
  vec2 original = p;
  float t = uT;
  vec2 cell = floor(vUv * uRes / 2.);
  float grain = hash(cell);
  float thread = hash(vec2(cell.x, 3.));
  float enter = uStill ? 0. : smoothstep(.08,1.1,uS);
  p.y -= enter * enter * (.25 * thread + grain * grain);
  float row = floor((original.y - .19) / .11);
  float d = row == 0. ? uStrips.x : row == 1. ? uStrips.y : row == 2. ? uStrips.z : 0.;
  float moving = float(row >= 0. && row == uDrag && !uStill);
  float damage = min(1., abs(d)*9. + moving*.35);
  float stripe = hash(vec2(floor(p.y*260.),floor(t*8.)));
  float block = hash(floor(p * vec2(18.,65.)) + floor(t*5.));
  p.x -= d + moving * (step(.78,stripe) * .04 + step(.92,block)*.09);
  float seam = fract((original.y - .19) / .11);
  float fray = damage * step(seam,thread * thread * (.16 + moving*.58));
  p.y -= fray * seam * .11;
  float pull = uTear.z * (1.-smoothstep(.0,.13,abs(p.x-uTear.x))) *
    smoothstep(-.012,.01,p.y-uTear.y) * (1.-smoothstep(.04,.48,p.y-uTear.y));
  p.y -= pull * (p.y-uTear.y) * (.5+thread);
  p.x += pull * (stripe-.5)*.084;

  // A wave of darkness travels out from the face when the last strip clicks home.
  float radius = length(p - vec2(0.,.35));
  float night = smoothstep(radius, radius + .22, uReveal * 1.65);
  float pulse = uPulse.y * float(uPulse.x == row && uReveal == 0.);
  night = max(night, smoothstep(.08,.92,pulse) * (.72+.28*thread));
  float sea = smoothstep(.59,.82,p.y);
  float pool = smoothstep(.74,.8,p.y) * (1.-smoothstep(.15,.26,abs(p.x)));
  float ripple = length((p - vec2(.056,.817)) * vec2(1.,2.8));
  float drop = fract(t*.22);
  float wave = uStill ? 0. : night * smoothstep(.47,.52,drop) * (1.-smoothstep(.52,.98,drop)) *
    sin(134.*ripple - 54.*drop) * exp(-14.*abs(ripple - (drop-.48)*.7));
  if (!uStill) {
    vec2 dist = (p-uSplash.xy)*vec2(1.,2.8);
    float crest = length(dist)-uSplash.z*.42;
    float impact = sin(crest*105.)*exp(-abs(crest)*14.)*(1.-smoothstep(.0,1.8,uSplash.z));
    p += normalize(dist+.00001)*impact*.03;
    wave += impact;
    p.y += .002 * sea * (sin(224.*p.y + sin(p.x*44.) + t) + sin(p.x*27.+t*1.6)) + .014*wave;
    p.x += .0025 * sea * sin(p.y*380. + t*.8);
  }
  damage = max(damage,pull);
  vec2 off = vec2(damage*(.002 + .01*moving) + fray*.008 + pull*.019,0.);
  vec3 c = world(p,night);
  if (damage > 0.) {
    c.r = world(p+off,night).r;
    c.b = world(p-off,night).b;
    c += damage * vec3(.07,.01,.095) + fray * vec3(.04,.2,.2);
    c = mix(c,vec3(1.,.04,.57),step(.97,block)*moving*.55);
  }
  // Pinpricks in the sky and a streak of reflected light on the lagoon.
  vec2 star = p * 103.;
  float spark = hash(floor(star));
  c += night * step(.972,spark) * (1.-smoothstep(.0,.14,length(fract(star)-.5))) *
       (1.-smoothstep(.21,.41,p.y)) * (.72+.27*sin(t*2.+spark*600.));
  c += vec3(.17,.55,.72)*pool*night*(.1+wave);
  if (night > 0. && !uStill && drop < .5) {
    // Ray-sphere intersection in camera space. Reflect the scene in the falling mercury.
    vec2 v = (p - vec2(.056,.338+1.92*drop*drop)) / max(.0001,.018*smoothstep(0.,.18,drop));
    v.y *= .86;
    if (dot(v,v)<1.) {
      vec3 n = vec3(v,sqrt(1.-dot(v,v)));
      vec3 r = reflect(vec3(0.,0.,-1.),n);
      vec3 metal = world(vec2(r.x*.84,.5+r.y*.48),.25) + pow(1.-n.z,2.)*.65;
      c = mix(c,metal,night);
    }
  }
  c += (grain-.5)*.032;
  gl_FragColor = vec4(mix(c,vec3(.59+.08*grain),enter * step(grain,enter)),1.);
}
`;
