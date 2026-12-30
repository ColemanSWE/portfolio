// GLSL for the page's one WebGL layer. Written in GLSL 1 style; three.js adds the
// compatibility defines (texture2D, gl_FragColor, varying) when it compiles for WebGL 2.

const NOISE = /* glsl */ `
  float hash3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float noise3(vec3 p){
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`;

// ---------- the dissolve: every image plane on the page ----------
export const DISSOLVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
`;

export const DISSOLVE_FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uS, uDir, uT, uHover, uAspect, uImgAspect, uCover;
  uniform vec2 uMouse, uRes;
  uniform vec3 uBg;
  varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec2 mirrored(vec2 v){ vec2 m = mod(v, 2.); return mix(m, 2. - m, step(1., m)); }
  vec2 cover(vec2 q){ float r = uAspect / uImgAspect; vec2 s = r > 1. ? vec2(1., 1. / r) : vec2(r, 1.); return (q - .5) * s + .5; }
  void main(){
    vec2 uv = vUv;
    vec2 cell = floor(uv * uRes / 2.);
    float colN = h(vec2(floor(uv.x * uRes.x / 3.), 7.));
    float pxN = h(cell);
    float s = smoothstep(0., 1., uS);
    // each pixel falls by its own noise value, so the image drips into streaks
    float fall = s * s * (.45 * colN + 1.4 * pxN * pxN);
    uv.y += fall * uDir;
    // a little depth from the cursor
    uv += (uMouse - .5) * (pxN - .5) * (.002 + .012 * uHover) * (1. + 3. * s);
    vec2 t = mix(uv, cover(uv), uCover);
    vec2 off = vec2(.001 + .035 * s + .003 * uHover, 0.);
    vec3 c = vec3(texture2D(uTex, mirrored(t + off)).r, texture2D(uTex, mirrored(t)).g, texture2D(uTex, mirrored(t - off)).b);
    if (uCover > .5 && uHover > .001) {
      // Stagger the embossing in print space. Only the light moves with the pointer.
      vec2 tile = vUv * uRes / 62.;
      tile.x += .5 * mod(floor(tile.y), 2.);
      vec2 id = floor(tile);
      vec2 jitter = vec2(h(id + 17.), h(id + 51.)) - .5;
      vec2 p = (fract(tile) - .5) * 62. + jitter * 15.;
      float shape = mod(id.x + 3. * id.y, 5.);
      float d;
      if (shape < .5) {
        // Four-point star, cut from four circular arcs.
        d = max(11. - length(abs(p) - 11.), max(abs(p.x),abs(p.y))-11.);
      } else if (shape < 1.5) {
        // Heart with two round lobes and a tapered point.
        vec2 q = vec2(abs(p.x), p.y);
        d = q.y > 7. - q.x ? length(q - vec2(4.,3.)) - 5.657
                            : (q.x - q.y - 9.) * .707;
      } else if (shape < 2.5) {
        d = max(length(p)-9., 8.3-length(p-vec2(4.,3.)));
      } else if (shape < 3.5) {
        d = (abs(p.x)*1.45 + abs(p.y) - 10.) * .568;
      } else {
        d = min(abs(max(length(p+vec2(0.,7.)),length(p-vec2(0.,7.)))-13.), abs(length(p)-3.));
      }
      // A narrow rounded ridge catches light along either side of the outline.
      float ridge = 1. - smoothstep(.55, 1.65, abs(d));
      vec2 slope = vec2(dFdx(d), dFdy(d)) * uRes;
      vec3 normal = normalize(vec3(normalize(slope + .00001) * d, .55));
      vec2 delta = (vUv - uMouse) * vec2(uAspect, 1.);
      vec3 light = normalize(vec3(-delta * 1.6 + (uMouse - .5) * 1.2, .82));
      float glint = pow(max(dot(normal, light), 0.), 14.) * ridge;
      float bend = dot(normal.xy, light.xy + vec2(.45, .35)) * ridge;
      float band = delta.x - delta.y * .62 + .09 * bend;
      float shine = exp(-6. * band * band - 1.45 * dot(delta, delta));
      float phase = fract(band * 1.52 + .31 * bend + .24 * length(delta) + .42);
      vec3 lilac = vec3(.68,.46,1.);
      vec3 foil = mix(lilac, vec3(1.,.58,.88), smoothstep(0.,.26,phase));
      foil = mix(foil, vec3(.38,.82,1.), smoothstep(.26,.51,phase));
      foil = mix(foil, vec3(.4,1.,.76), smoothstep(.51,.76,phase));
      foil = mix(foil, lilac, smoothstep(.76,1.,phase));
      vec2 edge = min(vUv, 1. - vUv) * uRes;
      float rim = 1. - smoothstep(1., 5., min(edge.x, edge.y));
      float weight = (.09 + .33 * shine) * (.8 + .32 * pxN + .6 * ridge) + .8 * rim;
      vec3 coated = mix(c, foil * (.54 + .76 * c), min(weight, .94));
      coated += (.18 + .34 * shine) * foil * ridge + glint * (.25 + .5 * shine);
      c = mix(c, coated, uHover * (1. - s));
    }
    // pixels drop out into grain as it dissolves
    float keep = step(s * .9, h(cell + 3.17));
    vec3 bg = uBg + (h(cell + floor(uT * 12.)) - .5) * .08;
    c = mix(c, bg, (1. - keep) * s);
    gl_FragColor = vec4(c, 1.);
  }
`;

// ---------- the contact globe: pearl ocean, black dot-matrix land, orbiting light ----------
export const GLOBE_VERT = /* glsl */ `
  varying vec3 vO; varying vec3 vN; varying vec3 vV;
  void main(){
    vO = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const GLOBE_FRAG = /* glsl */ `
  uniform sampler2D uLand; uniform float uT; uniform vec3 uL;
  varying vec3 vO; varying vec3 vN; varying vec3 vV;
  ${NOISE}
  void main(){
    vec3 o = normalize(vO), N = normalize(vN), V = normalize(vV), L = normalize(uL);
    float lat = asin(clamp(o.y, -1., 1.)), lon = -atan(o.z, o.x);
    // dots on a lat/long grid, sampling the land mask at each dot's centre
    float rows = 46.;
    float cy = (floor(lat / 3.14159 * rows) + .5) / rows * 3.14159;
    float cols = max(1., floor(rows * 2. * cos(cy)));
    float cx = (floor((lon / 6.28318 + .5) * cols) + .5) / cols;
    float land = step(.5, texture2D(uLand, vec2(cx, cy / 3.14159 + .5)).r);
    vec2 local = vec2(fract((lon / 6.28318 + .5) * cols) - .5, fract(lat / 3.14159 * rows) - .5);
    float dotm = smoothstep(.42, .28, length(local)) * land;
    // thin film anchored to the sphere, so it turns with it
    float ndv = clamp(dot(N, V), 0., 1.);
    float th = 280. + 420. * noise3(o * 2.2 + vec3(0., uT * .08, 0.));
    float cosT = sqrt(max(0., 1. - (1. - ndv * ndv) / 1.769));
    vec3 film = .5 + .5 * cos(6.28318 * 2.66 * th * cosT / vec3(650., 532., 450.));
    float diff = .62 + .38 * max(dot(N, L), 0.);
    vec3 R = reflect(-V, N);
    float spec = pow(max(dot(R, L), 0.), 70.) * 1.2 + pow(max(dot(R, L), 0.), 8.) * .12;
    float fres = pow(1. - ndv, 3.);
    vec3 ocean = mix(vec3(.95, .945, .93), film, .13) * diff;
    vec3 col = mix(ocean, vec3(.07, .07, .08), dotm) + spec + film * fres * .35;
    gl_FragColor = vec4(col, 1.);
  }
`;
