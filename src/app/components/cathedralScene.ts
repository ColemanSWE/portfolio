import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { FRAG, VERT, WATER } from './cathedralShaders';
import {
  BELL_AT, CLOCK_AT, RINGS, START_PEARLS, START_TURNS, STRING_AT, TUNED, UNWIND, aligned, detune, type Snapshot,
} from './cathedralRules';

export type CathedralScene = { set(next: Snapshot): void; strike(bell: number): void; dispose(): void };

const BAY = 5, HALF = 5.6, SPRING = 7, APEX = 8, FLOOR = -3.4, COLUMNS = 11, FIRST = 13;
const RIG = 9;
const acrossH = (x: number) => { const c = 2.914, r = HALF + c; return Math.sqrt(Math.max(0, r * r - (Math.abs(x) + c) ** 2)); };
const alongH = (z: number) => { const c = 11.55, r = BAY / 2 + c; return Math.sqrt(Math.max(0, r * r - (Math.abs(z) + c) ** 2)); };
const seeded = (n: number) => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); };
const ease = (t: number) => t * t * (3 - 2 * t);

/** Throws when WebGL is unavailable. `lost` fires if the context dies later. */
export function createCathedral(host: HTMLElement, reduce: boolean, lost: () => void): CathedralScene {
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  let ratio = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5);
  renderer.setPixelRatio(ratio);
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(.1, .3, .86);
  const camera = new THREE.PerspectiveCamera(52, 1, .1, 90);
  scene.add(camera);
  const rig = new THREE.Group();
  camera.add(rig);

  const shared = {
    uTime: { value: 4 }, uLit: { value: 0 }, uOpen: { value: 0 }, uWater: { value: 0 },
    uPulse: { value: new THREE.Vector3(99, 99, 99) }, uSway: { value: 0 }, uWake: { value: 0 },
  };
  const skin = (mode: number, world = true) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { ...shared, uBend: { value: world ? 1 : 0 }, uWave: { value: 0 }, uHi: { value: 0 } },
    defines: world ? { MODE: mode, FOG: 1 } : { MODE: mode },
    side: THREE.DoubleSide,
  });
  const instances = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number, place: (i: number, o: THREE.Object3D) => void) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      place(i, o);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const tube = (points: THREE.Vector3[], radius: number, segments = 40) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 7);
  const line = (n: number, f: (t: number) => THREE.Vector3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  // --- Nave ---------------------------------------------------------------
  const stone = skin(0), chrome = skin(1), plain = skin(1, false), checker = skin(5);
  const profile = [[1.15, FLOOR], [1.15, -2.2], [.85, -1.9], [.72, .4], [.9, .5], [.9, 1.4], [.68, 1.6], [.62, 5], [.85, 5.1], [.9, 6.1], [1.2, 6.8], [1.25, SPRING]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const shaft = new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(64), 40);
  const pos = shaft.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < 1.6 || y > 4.9) continue;
    const k = 1 + .1 * Math.cos(Math.atan2(pos.getZ(i), pos.getX(i)) * 8);
    pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
  }
  shaft.computeVertexNormals();
  instances(shaft, stone, COLUMNS * 2, (i, o) => o.position.set(i % 2 ? HALF : -HALF, 0, FIRST - (i >> 1) * BAY));

  const rib = skin(5);
  const across = line(32, t => { const x = (t * 2 - 1) * HALF; return new THREE.Vector3(x, SPRING + acrossH(x), 0); });
  instances(tube(across, .24), rib, COLUMNS, (i, o) => { o.position.z = FIRST - i * BAY; });
  const along = line(24, t => { const z = (t - .5) * BAY; return new THREE.Vector3(0, SPRING + alongH(z), z); });
  instances(tube(along, .2), chrome, COLUMNS * 2, (i, o) => o.position.set(i % 2 ? HALF : -HALF, 0, FIRST - ((i >> 1) + .5) * BAY));
  const diagonal = line(32, t => {
    const x = (t * 2 - 1) * HALF, z = (t - .5) * BAY;
    return new THREE.Vector3(x, SPRING + Math.max(acrossH(x), alongH(z)), z);
  });
  instances(tube(diagonal, .13), chrome, COLUMNS * 2, (i, o) => {
    o.position.z = FIRST - ((i >> 1) + .5) * BAY;
    if (i % 2) o.rotation.y = Math.PI;
    if (i % 2) o.scale.z = -1;
  });
  const web = new THREE.PlaneGeometry(HALF * 2, BAY, 36, 18).rotateX(-Math.PI / 2);
  const wp = web.attributes.position;
  for (let i = 0; i < wp.count; i++) wp.setY(i, SPRING + .1 + Math.max(acrossH(wp.getX(i)), alongH(wp.getZ(i))));
  web.computeVertexNormals();
  instances(web, stone, COLUMNS, (i, o) => { o.position.z = FIRST - (i + .5) * BAY; });

  const wall = new THREE.PlaneGeometry(60, 20);
  instances(wall, skin(3), 2, (i, o) => { o.position.set(i ? 9.6 : -9.6, 6, -14); o.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; });
  const end = new THREE.Mesh(new THREE.PlaneGeometry(26, 24), skin(4));
  end.position.set(0, 7, -40);
  scene.add(end);

  const beam = skin(6);
  beam.transparent = true; beam.depthWrite = false; beam.blending = THREE.CustomBlending;
  beam.blendSrc = THREE.OneFactor; beam.blendDst = THREE.OneFactor;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6, 50, 48, 1, true).rotateX(-Math.PI / 2), beam);
  cone.position.set(0, 4.5, -15);
  scene.add(cone);

  // --- Three arches that have fallen out of step ---------------------------
  const pointed = (path: THREE.Path, w: number, bottom: number, spring: number) => {
    const lift = w * 1.62;
    path.moveTo(-w, bottom).lineTo(w, bottom).lineTo(w, spring)
      .quadraticCurveTo(w, spring + lift * .68, 0, spring + lift).quadraticCurveTo(-w, spring + lift * .68, -w, spring);
  };
  const outline = new THREE.Shape(), inside = new THREE.Path();
  pointed(outline, 3.55, -4, .3); pointed(inside, 2.75, -3.2, .3);
  outline.holes.push(inside);
  const gate = new THREE.ExtrudeGeometry(outline, { depth: .7, bevelEnabled: true, bevelThickness: .22, bevelSize: .18, bevelSegments: 5, curveSegments: 24 });
  // Dome the flat faces' normals, or they mirror the room so well they vanish.
  const gn = gate.attributes.normal, gp = gate.attributes.position;
  for (let i = 0; i < gn.count; i++) if (Math.abs(gn.getZ(i)) > .8) gn.setXY(i, gp.getX(i) * .3, gp.getY(i) * .24);
  const trimPath = new THREE.Path(); pointed(trimPath, 3.15, -3.6, .3);
  const trim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    trimPath.getSpacedPoints(120).map(p => new THREE.Vector3(p.x, p.y, 1.02)), true), 150, .13, 8, true);
  const gates = [-4.5, -14.5, -24.5].map((z, i) => {
    const group = new THREE.Group(), body = skin(1);
    body.defines.TINT = 1;
    group.add(new THREE.Mesh(gate, body), new THREE.Mesh(trim, skin(2)));
    group.position.set(0, 3.25, z);
    group.rotation.z = START_TURNS[i] * Math.PI / 2;
    scene.add(group);
    return { group, body, hot: 0 };
  });

  // --- The stair the water remembers. Layer 1 is only seen by the mirror. --
  const STEPS = 42;
  const slab = new THREE.BoxGeometry(3.5, .24, .95);
  const stepY = (t: number) => -3.25 + 7.7 * Math.pow(t, .55);
  const home = (i: number, o: THREE.Object3D) => { const t = i / (STEPS - 1); o.position.set(0, stepY(t), 7 - 45.5 * t); };
  // Hung higher than the real one so its underside shows in the mirror at this angle.
  const ghostSkin = skin(5);
  const ghost = instances(slab, ghostSkin, STEPS, (i, o) => { const t = i / (STEPS - 1); o.position.set(0, 2.5 + 4.6 * t, 3 - 41.5 * t); });
  ghost.layers.set(1);
  const stairSkin = skin(5);
  stairSkin.uniforms.uHi.value = 1;
  const stairs = instances(slab, stairSkin, STEPS, home);

  // --- Things that should not be floating ----------------------------------
  const ball = new THREE.SphereGeometry(1, 48, 32), pearlSkin = skin(2);
  const adrift = [
    [-3.9, 1.1, 3, .62, 1], [4.1, .6, 1.4, .8, 1], [-3.4, 8.4, -6, .9, 1], [3.6, 7.2, -9, .55, 2], [-3.9, 5.2, -11, .38, 2],
    [4.1, 9.8, -17, 1.2, 1], [-2.6, 11, -20, .7, 2], [2.7, .4, -7, .34, 2], [-3.3, .3, -15, .5, 1],
  ].map(([x, y, z, r, mode], i) => {
    const mesh = new THREE.Mesh(ball, mode === 1 ? chrome : pearlSkin);
    mesh.position.set(x, y, z); mesh.scale.setScalar(r);
    scene.add(mesh);
    return { mesh, y, i };
  });
  // Upside-down stairs, climbing the vault for nobody.
  for (const side of [-1, 1]) instances(new THREE.BoxGeometry(1.5, .3, 1.1), checker, 13, (i, o) => {
    const a = i * .34 + side;
    o.position.set(side * (3.5 + Math.cos(a) * 1.1), 14 - i * .42, -8 + side * 5 + Math.sin(a) * 1.8);
    o.rotation.y = -a;
  });
  const DROPS = 130, dropAt = Array.from({ length: DROPS }, (_, i) => [
    (seeded(i + 1) - .5) * 10, seeded(i + 200) * 15, 6 - seeded(i + 400) * 34, .025 + seeded(i + 600) * .035]);
  const drops = instances(new THREE.SphereGeometry(1, 8, 6), chrome, DROPS, () => {});

  // --- Water ---------------------------------------------------------------
  const water = new Reflector(new THREE.PlaneGeometry(24, 62), { shader: WATER, textureWidth: 768, textureHeight: 768, multisample: 0, clipBias: .002 });
  const waterSkin = water.material as THREE.ShaderMaterial;
  Object.assign(waterSkin.uniforms, shared);
  water.rotation.x = -Math.PI / 2;
  water.position.z = -13;
  water.camera.layers.enable(1);
  scene.add(water);

  // --- Rig: whatever the visitor can touch, fixed to the glass -------------
  const cup = new THREE.LatheGeometry(new THREE.SplineCurve(
    [[.03, .62], [.2, .6], [.3, .45], [.34, .1], [.44, -.25], [.62, -.45], [.6, -.52], [.5, -.45]].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 64);
  const cord = new THREE.CylinderGeometry(.012, .012, 12, 6);
  const band = new THREE.TorusGeometry(.375, .035, 10, 64).rotateX(Math.PI / 2);
  const bells = BELL_AT.map(() => {
    const group = new THREE.Group(), body = skin(1, false), gem = skin(2, false);
    const rope = new THREE.Mesh(cord, plain), stripe = new THREE.Mesh(band, gem), clapper = new THREE.Mesh(ball, gem);
    rope.position.y = 6.55; clapper.position.y = -.55; clapper.scale.setScalar(.13);
    group.add(rope, new THREE.Mesh(cup, body), stripe, clapper);
    rig.add(group);
    return { group, body, clapper, since: 99, hot: 0 };
  });
  const cable = new THREE.CylinderGeometry(.03, .03, 1, 8, 200).rotateZ(Math.PI / 2);
  // Lay the string's u along its length, which is what the wave reads.
  const cu = cable.attributes.uv, cp = cable.attributes.position;
  for (let i = 0; i < cu.count; i++) cu.setX(i, cp.getX(i) + .5);
  const strings = STRING_AT.map(() => {
    const mesh = new THREE.Mesh(cable, skin(2, false));
    rig.add(mesh);
    return mesh;
  });
  const pearls = START_PEARLS.map(() => {
    const mesh = new THREE.Mesh(ball, skin(2, false));
    rig.add(mesh);
    return mesh;
  });
  const clock = new THREE.Group(), dial = new THREE.Group();
  const face = new THREE.RingGeometry(.86, .99, 96, 1);
  const fu = face.attributes.uv, fp = face.attributes.position;
  for (let i = 0; i < fu.count; i++) {
    const turn = (i % 97) / 96;
    fu.setXY(i, Math.hypot(fp.getX(i), fp.getY(i)) > .9 ? 1.99 : .01, turn);
  }
  dial.add(new THREE.Mesh(face, skin(7, false)),
    new THREE.Mesh(new THREE.TorusGeometry(1, .05, 16, 96), plain), new THREE.Mesh(new THREE.TorusGeometry(.85, .025, 12, 96), plain));
  for (let i = 0; i < 12; i++) {
    const stud = new THREE.Mesh(ball, plain);
    stud.position.set(Math.sin(i * Math.PI / 6) * 1.08, Math.cos(i * Math.PI / 6) * 1.08, 0);
    stud.scale.setScalar(i % 3 ? .045 : .085);
    dial.add(stud);
  }
  const spike = new THREE.ConeGeometry(.035, 1, 12).translate(0, .5, 0);
  const handSkin = skin(2, false);
  const hands = [.6, .42].map(length => {
    const hand = new THREE.Mesh(spike, handSkin);
    hand.scale.y = length;
    clock.add(hand);
    return hand;
  });
  const hub = new THREE.Mesh(ball, plain);
  hub.scale.setScalar(.08);
  clock.add(dial, hub);
  rig.add(clock);

  // --- State ---------------------------------------------------------------
  let state: Snapshot = { phase: 0, turns: START_TURNS, pearls: START_PEARLS, angle: 0, hover: -1, active: true };
  let frame = 0, last = 0, dead = false, visible = true, dirty = 90, fly = 0, slow = 0;
  let width = 1, height = 1, rain = 0, seenAngle = 0, bellsIn = 1, stringsIn = 0, clockIn = 0;
  const focus = [1, 1], aim = new THREE.Vector2(), look = new THREE.Vector2();
  const o = new THREE.Object3D(), v = new THREE.Vector3();
  const damp = (from: number, to: number, rate: number, dt: number) => reduce ? to : THREE.MathUtils.damp(from, to, rate, dt);

  const onGlass = (x: number, y: number) => {
    const h = 2 * RIG * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return v.set((x - .5) * h * camera.aspect, (.5 - y) * h, -RIG);
  };

  function draw(dt: number) {
    const { phase, turns, angle, hover } = state;
    const time = shared.uTime.value += reduce ? 0 : dt;
    const unit = 2 * RIG * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); // stage height
    const small = Math.min(1, camera.aspect / .95);

    const pulse = shared.uPulse.value;
    pulse.set(pulse.x + dt, pulse.y + dt, pulse.z + dt);
    const hovered = hover >= 0 && phase === 0 ? RINGS[hover] : [];
    const rung = bells.findIndex(b => b.since < .9);
    gates.forEach((g, i) => {
      const to = turns[i] * Math.PI / 2;
      g.group.rotation.z = damp(g.group.rotation.z, to, 2.6, dt);
      const hot = hovered.includes(i) || (rung >= 0 && RINGS[rung].includes(i));
      g.hot = damp(g.hot, hot ? .72 : 0, 6, dt);
      g.body.uniforms.uHi.value = g.hot;
    });
    const lit = phase > 0 || aligned(turns) ? 1 : 0;
    shared.uLit.value = damp(shared.uLit.value, lit, 1.3, dt);

    // Pearls pull the stair out of the noise.
    state.pearls.forEach((p, i) => { focus[i] = damp(focus[i], phase > 1 ? 0 : phase === 1 ? detune(p, i) : 1, 7, dt); });
    const blur = Math.max(focus[0], focus[1]);
    shared.uSway.value = damp(shared.uSway.value, phase === 1 ? .15 + (focus[0] + focus[1]) * .42 : 0, 3, dt);
    const seen = phase === 1 ? THREE.MathUtils.clamp(.94 - blur * 1.15 + (blur < .02 ? .1 : 0), .16, 1) : phase > 1 ? 1 : 0;
    stairSkin.uniforms.uHi.value = damp(stairSkin.uniforms.uHi.value, 1 - seen, 4, dt);
    ghostSkin.uniforms.uHi.value = damp(ghostSkin.uniforms.uHi.value, phase > 1 || (phase === 1 && blur < .02) ? 1 : .12, 3, dt);
    ghost.visible = ghostSkin.uniforms.uHi.value < .99;
    stairs.visible = stairSkin.uniforms.uHi.value < .995;
    if (stairs.visible) {
      for (let i = 0; i < STEPS; i++) {
        o.rotation.set(0, 0, 0); o.scale.setScalar(1);
        home(i, o);
        const a = seeded(i + 11) * 2 - 1, b = seeded(i + 77) * 2 - 1;
        o.position.x += Math.sign(a) * (.35 + Math.abs(a)) * focus[0] * 7.5;
        o.position.y += b * focus[1] * 6 + focus[1] * 1.6;
        o.rotation.z = b * focus[1] * 3; o.rotation.y = a * focus[0] * 3;
        o.updateMatrix();
        stairs.setMatrixAt(i, o.matrix);
      }
      stairs.instanceMatrix.needsUpdate = true;
    }

    // Time and tide run on the same crank.
    const back = phase > 2 ? 1 : phase === 2 ? THREE.MathUtils.clamp(-angle / UNWIND, -.08, 1) : 0;
    shared.uWater.value = damp(shared.uWater.value, back >= 1 ? FLOOR + .01 : back * (FLOOR + .3), phase > 2 ? 1.6 : 4, dt);
    water.position.y = shared.uWater.value;
    const wound = phase === 2 ? angle - seenAngle : 0;
    seenAngle = angle;
    shared.uWake.value = damp(shared.uWake.value, Math.min(1.5, Math.abs(wound) / 14), wound ? 12 : 1.4, dt);
    rain += reduce ? wound * .02 : dt * (phase > 2 ? -5 : phase === 2 ? 1.4 : 2) + wound * .055;
    dropAt.forEach(([x, y, z, r], i) => {
      o.position.set(x, shared.uWater.value + THREE.MathUtils.euclideanModulo(y - rain, 15), z);
      o.rotation.set(0, 0, 0); o.scale.set(r, r * 3.4, r); o.updateMatrix();
      drops.setMatrixAt(i, o.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
    adrift.forEach(a => {
      a.mesh.position.y = a.y + (a.y < 2 ? shared.uWater.value : 0) + Math.sin(time * .6 + a.i * 2) * .17;
    });

    // Bells
    bellsIn = damp(bellsIn, phase === 0 ? 1 : 0, 1.8, dt);
    bells.forEach((b, i) => {
      b.since += dt;
      b.group.visible = bellsIn > .01;
      b.group.position.copy(onGlass(BELL_AT[i][0], BELL_AT[i][1] - (1 - bellsIn) * .9));
      b.group.scale.setScalar(Math.min(unit * .15, unit * camera.aspect * .2) * [.82, 1, 1.12][i]);
      const swing = reduce ? 0 : Math.exp(-b.since * .9) * Math.sin(b.since * 6.5) * .42;
      b.group.rotation.z = swing + (reduce ? 0 : Math.sin(time * .7 + i * 2) * .025);
      b.group.rotation.x = .16;
      b.clapper.position.x = -swing * .7;
      b.hot = damp(b.hot, hover === i ? .3 : 0, 9, dt);
      b.body.uniforms.uHi.value = b.hot;
    });

    // Strings, then the clock whose hands the pearls become
    stringsIn = damp(stringsIn, phase === 1 ? 1 : 0, 2.4, dt);
    clockIn = damp(clockIn, phase === 2 ? 1 : 0, phase > 2 ? 1.5 : 2.2, dt);
    strings.forEach((s, i) => {
      s.visible = stringsIn > .01;
      s.position.copy(onGlass(.5, STRING_AT[i]));
      s.scale.set(unit * camera.aspect * 1.02 * stringsIn, 1, 1);
      (s.material as THREE.ShaderMaterial).uniforms.uHi.value = 1 - focus[i] * .7;
      (s.material as THREE.ShaderMaterial).uniforms.uWave.value = focus[i] * .42;
    });
    const size = Math.min(unit * .23, unit * camera.aspect * .33);
    clock.visible = phase === 2 || (phase > 2 && clockIn > .01);
    clock.position.copy(onGlass(CLOCK_AT[0], CLOCK_AT[1]));
    clock.scale.setScalar(size * (phase > 2 ? 1 + (1 - clockIn) * 5 : clockIn));
    clock.rotation.x = -.14;
    dial.rotation.z = -THREE.MathUtils.degToRad(angle);
    const tick = reduce ? 0 : Math.floor(time) + ease(Math.min(1, (time % 1) * 5));
    const handAngle = [THREE.MathUtils.degToRad(angle) + tick * .1, THREE.MathUtils.degToRad(angle) / 12 + 2.1];
    hands.forEach((h, i) => { h.rotation.z = -handAngle[i]; });
    pearls.forEach((p, i) => {
      if (phase < 2) onGlass(phase ? state.pearls[i] : START_PEARLS[i], STRING_AT[i] + (phase ? 0 : .02 + Math.sin(time + i * 2) * .006));
      else if (phase === 2) {
        const r = size * [.68, .5][i];
        onGlass(CLOCK_AT[0], CLOCK_AT[1]);
        v.x += Math.sin(handAngle[i]) * r; v.y += Math.cos(handAngle[i]) * r; v.z += .1;
      } else onGlass(i ? .5 + .2 * small : .5 - .2 * small, .56 + Math.sin(time + i * 2) * .008);
      if (phase === 4) v.x *= 1 + fly * 6;
      const rate = phase === 1 ? 26 : phase === 2 && clockIn > .97 ? 40 : 4;
      if (reduce || p.userData.set !== true) p.position.copy(v); else p.position.lerp(v, 1 - Math.exp(-rate * dt));
      p.userData.set = true;
      const tuned = phase === 1 && state.pearls[i] === TUNED[i];
      p.scale.setScalar(unit * (phase === 2 ? .019 : .034) * (.75 + .25 * small));
      (p.material as THREE.ShaderMaterial).uniforms.uHi.value = tuned ? .7 : 0;
    });

    // Rose, and the way out through it
    shared.uOpen.value = damp(shared.uOpen.value, phase === 4 ? 1 : phase === 3 ? .52 : 0, 1.6, dt);
    if (phase === 4 && !reduce) fly = Math.min(1, fly + dt / 4.2);
    const t = ease(fly);
    look.lerp(aim, reduce ? 1 : 1 - Math.exp(-3 * dt));
    const z = 13 - 50 * t;
    camera.position.set(look.x * .55 * (1 - t), THREE.MathUtils.lerp(2.75, 7.2, ease(Math.min(1, t * 1.15))) + (reduce ? 0 : Math.sin(time * .5) * .06), z);
    camera.lookAt(look.x * .9 * (1 - t), THREE.MathUtils.lerp(4.35, 7.2, t) - look.y * .35 * (1 - t), -40);
    camera.rotation.z = Math.sin(t * Math.PI) * .12;
    renderer.render(scene, camera);
  }

  function loop(now: number) {
    frame = 0;
    if (dead || !state.active || !visible || document.hidden) { last = 0; return; }
    const raw = last ? (now - last) / 1000 : .016;
    last = now;
    // Reduced motion only draws after something has actually changed.
    if (!reduce || dirty > 0) { dirty--; draw(Math.min(raw, .05)); }
    slow = raw > .03 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 40 && ratio > .7) {
      ratio = Math.max(.7, ratio * .8); slow = 0;
      renderer.setPixelRatio(ratio);
    }
    frame = requestAnimationFrame(loop);
  }
  const wake = () => { dirty = 90; if (!frame && !dead) frame = requestAnimationFrame(loop); };

  const resize = new ResizeObserver(() => {
    width = Math.max(1, host.clientWidth); height = Math.max(1, host.clientHeight);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 52 + (1 - camera.aspect) * 26 : 52;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    wake();
  });
  resize.observe(host);
  const seenBy = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  seenBy.observe(host);
  const move = (e: PointerEvent) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const rect = host.getBoundingClientRect();
    aim.set(THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width * 2 - 1, -1, 1), THREE.MathUtils.clamp((e.clientY - rect.top) / rect.height * 2 - 1, -1, 1));
  };
  addEventListener('pointermove', move, { passive: true });
  document.addEventListener('visibilitychange', wake);
  const onLost = (e: Event) => { e.preventDefault(); if (!dead) lost(); };
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  // A driver that rejects the shaders gets the drawing instead.
  renderer.debug.onShaderError = (gl, _program, vertex, fragment) => {
    console.error('Cathedral shader:', gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment));
    if (!dead) queueMicrotask(() => { if (!dead) lost(); });
  };

  return {
    set(next) { state = next; wake(); },
    strike(i) {
      bells[i].since = 0;
      if (!reduce) shared.uPulse.value.setComponent(i, 0);
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      resize.disconnect(); seenBy.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', wake);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
        if (node instanceof THREE.InstancedMesh) node.dispose();
      });
      water.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
