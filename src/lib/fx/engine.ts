import * as THREE from 'three';
import { DISSOLVE_FRAG, DISSOLVE_VERT, GLOBE_FRAG, GLOBE_VERT } from './shaders';

/*
  One off-screen WebGL renderer draws every image on the page. Each placeholder element gets its own 2D
  canvas, and every frame the renderer draws that element's plane and copies the pixels into it. The
  canvases live in the normal page flow, so they scroll natively with the page: no lag behind the
  browser's compositor-driven scrolling on phones (a fixed overlay synced in JS visibly jitters there).
  Images dissolve as they scroll in and out.

  Markup contract (all optional):
    [data-fx-plane="/url.jpg"]   an image plane; [data-fx-bg] sets the colour pixels dissolve into
    [data-fx-globe="/land.png"]  the contact globe (drag to spin)
  Elements get the class `fx-on` once WebGL has taken them over, which hides their fallback.
*/

type Uniforms = Record<string, THREE.IUniform>;
type Kind = 'image' | 'scene';
interface Plane { el: HTMLElement; scene: THREE.Scene; u: Uniforms; cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; hover: number; target: number; kind: Kind; hoverable: boolean }
interface Source { el: HTMLElement; render: (t: number, mx: number, my: number) => void }

const PAPER = 0xebeae6;

export function startFx(): () => void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false });
  } catch {
    return () => {}; // no WebGL: the fallback images stay visible
  }
  // Every texture and colour here is used as authored sRGB and every screen material is a raw
  // ShaderMaterial, so colour management stays off (matches the approved prototype exactly).
  THREE.ColorManagement.enabled = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr());

  let dead = false;
  const cleanups: (() => void)[] = [];
  const listen = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
    window.addEventListener(type, fn, opts);
    cleanups.push(() => window.removeEventListener(type, fn));
  };

  const planeCam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1);
  const quad = new THREE.PlaneGeometry(1, 1);
  const planes: Plane[] = [];
  const sources: Source[] = [];
  function addPlane(el: HTMLElement, tex: THREE.Texture, opts: { bg: string | number; cover?: boolean; kind: Kind; imgAspect?: number; hoverable?: boolean }) {
    const u: Uniforms = {
      uTex: { value: tex }, uS: { value: 0 }, uDir: { value: 1 }, uT: { value: 0 }, uHover: { value: 0 },
      uAspect: { value: 1 }, uImgAspect: { value: opts.imgAspect ?? 1 }, uCover: { value: opts.cover ? 1 : 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uRes: { value: new THREE.Vector2(1, 1) }, uBg: { value: new THREE.Color(opts.bg) },
    };
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: u, vertexShader: DISSOLVE_VERT, fragmentShader: DISSOLVE_FRAG })));
    const cv = document.createElement('canvas');
    cv.className = 'fx-canvas';
    cv.setAttribute('aria-hidden', 'true');
    el.prepend(cv);
    cleanups.push(() => cv.remove());
    const p: Plane = { el, scene, u, cv, ctx: cv.getContext('2d')!, hover: 0, target: 0, kind: opts.kind, hoverable: opts.hoverable ?? true };
    if (p.hoverable) {
      const enter = () => (p.target = 1), leave = () => (p.target = 0);
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointerleave', leave);
      cleanups.push(() => { el.removeEventListener('pointerenter', enter); el.removeEventListener('pointerleave', leave); });
    }
    el.classList.add('fx-on');
    cleanups.push(() => el.classList.remove('fx-on'));
    planes.push(p);
    return p;
  }

  const renderInto = (rt: THREE.WebGLRenderTarget, s: THREE.Scene, c: THREE.Camera, clear: number) => {
    renderer.setRenderTarget(rt);
    renderer.setClearColor(clear, 1);
    renderer.clear();
    renderer.render(s, c);
    renderer.setRenderTarget(null);
    renderer.setClearColor(0x000000, 0);
  };
  const newTarget = () => new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  /* ---------------- image planes ---------------- */
  const loader = new THREE.TextureLoader();
  document.querySelectorAll<HTMLElement>('[data-fx-plane]').forEach((el) => {
    loader.load(el.dataset.fxPlane!, (tex) => {
      if (dead) return;
      tex.minFilter = THREE.LinearFilter;
      const img = tex.image as HTMLImageElement;
      addPlane(el, tex, { bg: el.dataset.fxBg ?? '#1a1a1c', cover: true, kind: 'image', imgAspect: img.width / img.height });
    });
  });

  /* ---------------- contact globe ---------------- */
  const globeEl = document.querySelector<HTMLElement>('[data-fx-globe]');
  if (globeEl) {
    const gs = new THREE.Scene(), gc = new THREE.PerspectiveCamera(35, 1, 0.1, 20);
    gc.position.set(0, 0, 4.2);
    const grt = newTarget();
    const globe = new THREE.Group();
    globe.rotation.set(0.4, -1.2, 0);
    gs.add(globe);
    const lines = new THREE.LineBasicMaterial({ color: 0x111112, transparent: true, opacity: 0.8 });
    const ring = (pts: THREE.Vector3[]) => globe.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lines));
    for (let la = -75; la <= 75; la += 15) {
      const pts: THREE.Vector3[] = [], y = Math.sin((la * Math.PI) / 180), rr = Math.cos((la * Math.PI) / 180);
      for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t) * rr, y, Math.sin(t) * rr)); }
      ring(pts);
    }
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (let lo = 0; lo < 180; lo += 15) {
      const pts: THREE.Vector3[] = [];
      for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t), Math.sin(t), 0).applyAxisAngle(yAxis, (lo * Math.PI) / 180)); }
      ring(pts);
    }
    const land = loader.load(globeEl.dataset.fxGlobe!);
    const light = new THREE.Vector3(0.5, 0.5, 1).normalize();
    const pearl = new THREE.ShaderMaterial({ uniforms: { uLand: { value: land }, uT: { value: 0 }, uL: { value: light } }, vertexShader: GLOBE_VERT, fragmentShader: GLOBE_FRAG });
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 96, 64), pearl));
    // Helsinki
    const la = (60.17 * Math.PI) / 180, lo = (-24.94 * Math.PI) / 180;
    const hp = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2d9a }));
    pin.position.copy(hp);
    globe.add(pin, new THREE.Line(new THREE.BufferGeometry().setFromPoints([hp, hp.clone().multiplyScalar(1.4)]), new THREE.LineBasicMaterial({ color: 0xff2d9a })));

    addPlane(globeEl, grt.texture, { bg: PAPER, kind: 'scene', hoverable: false });
    const layout = () => { const w = globeEl.clientWidth, d = Math.min(window.devicePixelRatio || 1, 2); if (w) grt.setSize(Math.round(w * d), Math.round(w * d)); };
    layout();
    listen('resize', layout);

    let drag: number | null = null, vel = 0;
    const down = (e: PointerEvent) => { drag = e.clientX; globeEl.setPointerCapture(e.pointerId); };
    const mv = (e: PointerEvent) => { if (drag === null) return; vel = (e.clientX - drag) * 0.01; globe.rotation.y += vel; drag = e.clientX; };
    const up = () => (drag = null);
    globeEl.addEventListener('pointerdown', down);
    globeEl.addEventListener('pointermove', mv);
    globeEl.addEventListener('pointerup', up);
    globeEl.addEventListener('pointercancel', up);
    cleanups.push(() => { globeEl.removeEventListener('pointerdown', down); globeEl.removeEventListener('pointermove', mv); globeEl.removeEventListener('pointerup', up); globeEl.removeEventListener('pointercancel', up); });

    sources.push({
      el: globeEl,
      render: (t) => {
        pearl.uniforms.uT.value = t;
        light.set(Math.sin(t * 0.35) * 1.3, 0.55 + 0.25 * Math.sin(t * 0.21), 1).normalize();
        if (drag === null) { vel *= 0.95; globe.rotation.y += (reduce ? 0 : 0.004) + vel; }
        renderInto(grt, gs, gc, PAPER);
      },
    });
  }

  /* ---------------- frame loop ---------------- */
  let W = 0, H = 0, mx = 0, my = 0, RW = 0, RH = 0;
  // the off-screen drawing buffer only ever grows, to fit the largest plane drawn so far
  const ensureSize = (w: number, h: number) => {
    if (w <= RW && h <= RH) return;
    RW = Math.max(RW, w, W); RH = Math.max(RH, h, H);
    renderer.setSize(RW, RH, false);
  };
  const resize = () => {
    W = window.innerWidth; H = window.innerHeight;
    if (renderer.getPixelRatio() !== dpr()) { renderer.setPixelRatio(dpr()); RW = RH = 0; }
    ensureSize(W, H);
  };
  resize();
  listen('resize', resize);
  listen('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });

  let raf = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const t = reduce ? 0 : now / 1000;
    const mxN = W ? (mx / W - 0.5) * 2 : 0, myN = H ? (my / H - 0.5) * 2 : 0;
    for (const s of sources) {
      const r = s.el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) s.render(t, mxN, myN);
    }
    const d = renderer.getPixelRatio(), gl = renderer.domElement;
    for (const p of planes) {
      const r = p.el.getBoundingClientRect();
      if (!(r.bottom > 0 && r.top < H && r.width > 0 && r.height > 0)) continue;
      const w = Math.ceil(r.width), h = Math.ceil(r.height);
      const cw = Math.floor(w * d), ch = Math.floor(h * d);
      if (p.cv.width !== cw || p.cv.height !== ch) { p.cv.width = cw; p.cv.height = ch; }
      ensureSize(w, h);
      // dissolve on the way out (top) and assemble on the way in (bottom)
      let s = 0, dir = 1;
      if (p.kind === 'image') {
        // Keep short, stacked screenshots intact while they fit on screen.
        dir = r.top < 0 ? 1 : -1;
        s = Math.max(0, -r.top, r.bottom - H) * 1.3 / r.height;
      }
      else if (r.top < H * 0.12) s = ((H * 0.12 - r.top) / r.height) * 1.3;
      else if (r.bottom > H * 0.92) { s = ((r.bottom - H * 0.92) / r.height) * 1.3; dir = -1; }
      p.u.uS.value = Math.min(s, 1.4);
      p.u.uDir.value = dir;
      p.hover += (p.target - p.hover) * 0.06;
      p.u.uHover.value = p.hover;
      p.u.uT.value = t;
      p.u.uAspect.value = r.width / r.height;
      (p.u.uRes.value as THREE.Vector2).set(r.width, r.height);
      (p.u.uMouse.value as THREE.Vector2).set(Math.min(Math.max((mx - r.left) / r.width, 0), 1), Math.min(Math.max(1 - (my - r.top) / r.height, 0), 1));
      // draw this plane into the bottom-left corner of the buffer, then copy it into the element's canvas
      renderer.setViewport(0, 0, w, h);
      renderer.setScissor(0, 0, w, h);
      renderer.setScissorTest(true);
      renderer.render(p.scene, planeCam);
      renderer.setScissorTest(false);
      p.ctx.drawImage(gl, 0, gl.height - ch, cw, ch, 0, 0, cw, ch);
    }
  };
  raf = requestAnimationFrame(frame);

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    cleanups.forEach((c) => c());
    renderer.dispose();
  };
}
