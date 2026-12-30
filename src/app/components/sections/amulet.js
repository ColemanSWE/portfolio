// Parametric silver amulet. The canvas only redraws on resize or interaction.
export function mountAmulet(canvas, el) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!gl) return;
  const sin = Math.sin,
    cos = Math.cos,
    pi = Math.PI,
    tau = 2 * pi;
  let data = [],
    indices = [];
  function mesh(n, m, f, mat = 0) {
    const base = data.length / 7;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        let u = i / n,
          v = j / m,
          p = f(u, v),
          d = 0.0001,
          a = f(Math.min(1, u + d), v),
          b = f(Math.max(0, u - d), v),
          c = f(u, v + d),
          e = f(u, v - d);
        let [x, y, z] = a.map((k, l) => k - b[l]),
          [r, s, t] = c.map((k, l) => k - e[l]);
        let N = [y * t - z * s, z * r - x * t, x * s - y * r],
          L = Math.hypot(...N) || 1;
        data.push(...p, ...N.map((k) => k / L), mat);
        let k = base + i * (m + 1) + j;
        if (i * j) indices.push(k, k - 1, k - m - 2, k, k - m - 2, k - m - 1);
      }
  }
  function ball(x, y, z, r, mat = 0, sy = 1) {
    mesh(
      16,
      24,
      (u, v) => [
        x + r * sin(pi * u) * cos(tau * v),
        y + r * sy * cos(pi * u),
        z + r * sin(pi * u) * sin(tau * v),
      ],
      mat,
    );
  }
  function tube(path, width, flat = 1, mat = 0, n = 52, m = 14) {
    mesh(
      n,
      m,
      (u, v) => {
        let [x, y, z] = path(u),
          [a, b] = path(u + 0.0001),
          dx = a - x,
          dy = b - y,
          l = Math.hypot(dx, dy) || 1,
          w = width(u);
        return [
          x + (w * cos(v * tau) * dy) / l,
          y - (w * cos(v * tau) * dx) / l,
          z + w * flat * sin(v * tau),
        ];
      },
      mat,
    );
  }
  // Inflated silver heart
  mesh(
    108,
    150,
    (u, v) => {
      let y = -cos(pi * u),
        x = sin(pi * u) * cos(tau * v),
        z = sin(pi * u) * sin(tau * v);
      return [
        0.625 * x * (1 + 0.43 * y),
        0.64 * y -
          0.19 * Math.exp(-x * x * 15) * Math.max(y, 0) ** 3 +
          0.16 * x * x -
          0.05,
        0.43 * z * (1 + 0.3 * y),
      ];
    },
    2,
  );
  for (let side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      let k = i / 9;
      let wing = (t) => [
        side * (0.42 + (1.42 - 0.78 * k) * t + 0.12 * sin(pi * t)),
        0.1 - 0.41 * k + (0.92 - 1.21 * k) * t ** 2.5 + 0.18 * sin(pi * t),
        -0.14 - 0.2 * t + 0.14 * sin(pi * t) + 0.024 * i,
      ];
      let width = (t) =>
        (0.114 - 0.038 * k) * (0.48 + sin(pi * t) ** 0.7) * (1 - t ** 4) +
        0.0001;
      tube(wing, width, 0.49);
      tube(
        (t) => {
          let [x, y, z] = wing(t);
          return [x, y, z + width(t) * 0.49];
        },
        (t) => 0.014 * (1 - t),
        0.9,
        0,
        32,
        8,
      );
    }
    for (let j = 0; j < 3; j++) {
      let curl = (t) => {
        let a = t * pi * 1.77,
          r = (0.36 - 0.07 * j) * (1 - 0.9 * t);
        return [
          side * (0.71 + 0.1 * j + r * sin(a)),
          0.12 - 0.19 * j - r * cos(a),
          0.04 + 0.04 * j + 0.06 * sin(a),
        ];
      };
      tube(curl, (t) => 0.047 * (1 - t) + 0.003);
      ball(...curl(1), 0.027);
    }
  }
  // Armillary ring and pearl settings
  for (let j of [0, 1]) {
    let halo = (t) => [
      (0.53 - j * 0.047) * cos(t * tau),
      0.73 + 0.083 * sin(t * tau) - 0.07 * cos(t * tau),
      0.39 * sin(t * tau),
    ];
    tube(halo, () => (j ? 0.005 : 0.014), 1, 0, 180);
  }
  let ring = (t) => [
    1.32 * cos(t * tau),
    0.32 * sin(t * tau) + 0.22 * cos(t * tau),
    0.77 * sin(t * tau),
  ];
  tube(ring, () => 0.012, 1, 0, 180);
  tube(
    (t) => [0.185 * cos(t * tau), 0.052 + 0.222 * sin(t * tau), 0.426],
    () => 0.015,
    1,
    0,
    96,
  );
  tube(
    (t) => [0, -0.685 - 0.18 * t, 0],
    () => 0.009,
  );
  ball(0, -0.95, 0, 0.052, 0, 2);
  const opaqueCount = indices.length;
  // Oval brilliant cut: girdle, staggered star facets and a flat table.
  function facet(...points) {
    for (const pt of points) {
      indices.push(data.length / 7);
      data.push(...pt, 0, 0, 1, 1);
    }
  }
  function cut(i, r, z) {
    return [
      0.182 * r * cos((i * tau) / 12),
      0.052 + 0.219 * r * sin((i * tau) / 12),
      z,
    ];
  }
  for (let i = 0; i < 12; i++) {
    const A = cut(i, 1, 0.424),
      B = cut(i + 1, 1, 0.424),
      C = cut(i + 0.5, 0.8, 0.503),
      D = cut(i - 0.5, 0.8, 0.503),
      E = cut(i, 0.49, 0.547),
      F = cut(i + 1, 0.49, 0.547);
    facet(A, B, C);
    facet(A, C, E);
    facet(A, E, D);
    facet(C, F, E);
    facet(E, F, cut(0, 0, 0.547));
  }
  const p = gl.createProgram();
  function shader(type, src) {
    let s = gl.createShader(type);
    gl.shaderSource(s, '#version 300 es\n' + src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
    gl.deleteShader(s);
  }
  shader(
    gl.VERTEX_SHADER,
    `layout(location=0) in vec3 pos;layout(location=1) in vec3 normal;layout(location=2) in float mat;
uniform vec4 view;uniform vec2 tilt;out vec3 local;out vec3 N;out float M;out vec3 P;
void main(){
 float a=tilt.x,b=tilt.y;
 mat3 rot=mat3(1,0,0,0,cos(b),sin(b),0,-sin(b),cos(b))*mat3(cos(a),0,sin(a),0,1,0,-sin(a),0,cos(a));
 local=pos;P=rot*pos;N=rot*normal;M=mat;
 gl_Position=vec4(P.xy*view.xy+view.zw,-P.z*.35,1.0-P.z*.09);
}`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;in vec3 local;in vec3 N;in vec3 P;in float M;out vec4 col;
void main(){
 vec3 n=normalize(N),v=normalize(vec3(-P.xy*.12,1.)),r=reflect(-v,n);
 float h=r.y+.14*sin(6.*r.x+P.y*2.)+.09*cos(7.*r.z+P.x);
 vec3 c=mix(vec3(.045,.04,.091),vec3(.69,.75,.98),smoothstep(.0,.48,h));
 c=mix(c,vec3(.98,.96,1.),smoothstep(.5,.57,h));
 c=mix(c,vec3(.15,.16,.28),smoothstep(.8,1.,h));
 c+=vec3(.89,.87,.93)*smoothstep(.06,.53,-h);
 c*=1.-.86*smoothstep(.72,.76,-h);
 c+=vec3(.7,.82,1.)*smoothstep(.94,.99,cos(r.x*9.+r.z*3.));
 c+=vec3(1.3)*smoothstep(.965,.99,dot(r,normalize(vec3(-.6,.7,.5))));
 c=mix(c,vec3(.91,.94,1.),pow(1.-abs(dot(n,v)),4.));
 if(M>.5 && M<1.5){
   vec3 face=normalize(cross(dFdx(P),dFdy(P)));
   vec3 ray=reflect(-v,face);
   vec2 q=(local.xy-vec2(0.,.052))/vec2(.182,.219);
   float star=abs(cos(6.*atan(q.y,q.x)+ray.x*2.));
   float light=.5+.5*sin(dot(ray,vec3(13.,8.,5.))+star*3.);
   vec3 sapphire=mix(vec3(.006,.009,.21),vec3(.035,.31,1.),light*light);
   sapphire+=vec3(.36,.79,1.)*pow(star,12.)*length(q);
   sapphire+=smoothstep(.88,.99,dot(ray,normalize(vec3(-.6,.65,.38))));
   col=vec4(sapphire,.77+.18*length(q));return;
 }
 col=vec4(c,1.);
}`,
  );
  const buffers = [];
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.enable(gl.DEPTH_TEST);
  for (const [target, arr] of [
    [gl.ARRAY_BUFFER, new Float32Array(data)],
    [gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices)],
  ]) {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, arr, gl.STATIC_DRAW);
  }
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
  }
  let a = -0.12,
    b = 0.09,
    tx = a,
    ty = b,
    down = null,
    frame = 0;
  function draw() {
    frame = 0;
    a += (tx - a) * 0.15;
    b += (ty - b) * 0.15;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(gl.getUniformLocation(p, 'tilt'), a, b);
    gl.drawElements(gl.TRIANGLES, opaqueCount, gl.UNSIGNED_INT, 0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(
      gl.SRC_ALPHA,
      gl.ONE_MINUS_SRC_ALPHA,
      gl.ONE,
      gl.ONE_MINUS_SRC_ALPHA,
    );
    gl.drawElements(
      gl.TRIANGLES,
      indices.length - opaqueCount,
      gl.UNSIGNED_INT,
      opaqueCount * 4,
    );
    gl.disable(gl.BLEND);
    if (Math.abs(a - tx) + Math.abs(b - ty) > 0.001) queue();
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  el.onpointerdown = (e) => {
    down = [e.clientX, e.clientY, a, b];
    el.setPointerCapture(e.pointerId);
  };
  el.onpointerleave = () => {
    if (!down) {
      tx = -0.12;
      ty = 0.09;
      queue();
    }
  };
  el.onpointermove = (e) => {
    if (!down) {
      if (
        e.pointerType === 'mouse' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        let r = el.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width - 0.5;
        ty = 0.3 - ((e.clientY - r.top) / r.height) * 0.45;
        queue();
      }
      return;
    }
    let dx = e.clientX - down[0],
      dy = e.clientY - down[1];
    tx = Math.max(-1, Math.min(1, down[2] + (dx * 3) / el.clientWidth));
    ty = Math.max(-1, Math.min(1, down[3] + dy * 0.009));
    queue();
  };
  el.onlostpointercapture = () => {
    down = null;
    tx = -0.12;
    ty = 0.09;
    queue();
  };
  const observer = new ResizeObserver(() => {
    const w = (canvas.width = Math.min(
      1900,
      Math.round(canvas.clientWidth * devicePixelRatio),
    ));
    if (!w) return;
    const h = (canvas.height = Math.round(w * 0.575));
    gl.viewport(0, 0, w, h);
    gl.uniform4f(gl.getUniformLocation(p, 'view'), 0.5, (0.5 * w) / h, 0, 0);
    draw();
    el.classList.add('rendered');
  });
  observer.observe(canvas);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    el.onpointerdown =
      el.onpointermove =
      el.onlostpointercapture =
      el.onpointerleave =
        null;
    buffers.forEach((buffer) => gl.deleteBuffer(buffer));
    gl.deleteProgram(p);
  };
}
