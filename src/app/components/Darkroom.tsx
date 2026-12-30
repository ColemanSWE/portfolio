import { useEffect, useRef, useState } from 'react';

type Mode = 'edges' | 'tear' | 'print';
const labels = { edges: 'Edge scan', tear: 'Signal loss', print: 'Ink coverage' };
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function processor(canvas: HTMLCanvasElement, img: HTMLImageElement, mode: Mode) {
  const w = canvas.width = 960;
  const h = canvas.height = mode === 'edges' ? 720 : 540;
  const ctx = canvas.getContext('2d')!;
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale, dh = img.height * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  const source = ctx.getImageData(0, 0, w, h).data;
  const output = ctx.createImageData(w, h);
  const pixels = output.data;
  const light = new Uint8Array(w * h);
  for (let i = 0; i < light.length; i++) {
    light[i] = (source[i * 4] + 2 * source[i * 4 + 1] + source[i * 4 + 2]) / 4;
  }
  if (mode === 'edges') {
    // Derive a contour print from the actual still, independent of the game's renderer.
    for (let i = 0; i < light.length; i++) {
      const x = i % w, y = Math.floor(i / w);
      const edge = Math.abs(light[i] - light[i + 2]) + Math.abs(light[i] - light[i + 2 * w]);
      const ink = Math.min(1, edge / 68);
      const grid = x % 48 === 0 || y % 48 === 0 ? 20 : 0;
      pixels.set([12 + ink * 190, 18 + grid + ink * 225, 50 + grid + ink * 205, 255], i * 4);
    }
    return (v: number) => {
      const cut = Math.round(v * w);
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      ctx.putImageData(output, 0, 0, 0, 0, cut, h);
    };
  }
  return (v: number) => {
    for (let y = 0; y < h; y++) {
      const band = Math.floor(y / 13);
      const jump = Math.round(v * (Math.sin(y / 47) * 24 + Math.sin(band * 19) ** 9 * 200));
      const split = Math.round(v * (10 + 16 * Math.cos(y / 32)));
      for (let x = 0; x < w; x++) {
        const i = y * w + x, k = i * 4;
        if (mode === 'tear') {
          const u = x + jump + w;
          pixels[k] = source[(y * w + (u + split) % w) * 4];
          pixels[k + 1] = source[(y * w + u % w) * 4 + 1];
          pixels[k + 2] = source[(y * w + (u - split) % w) * 4 + 2];
        } else {
          const tone = light[i - x % 4 - y % 4 * w] / 255;
          const threshold = bayer[(y >> 2 & 3) * 4 + (x >> 2 & 3)] / 16;
          const paper = tone + (threshold - .47) * .46 > .19 + .56 * v;
          pixels[k] = paper ? 202 : 45;
          pixels[k + 1] = paper ? 255 : 15;
          pixels[k + 2] = paper ? 235 : 92;
        }
        pixels[k + 3] = 255;
      }
    }
    ctx.putImageData(output, 0, 0);
  };
}

export default function Darkroom({ src, mode }: { src: string; mode: Mode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const render = useRef<(v: number) => void>(null);
  const [value, setValue] = useState(48);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      render.current = processor(canvas.current!, img, mode);
      render.current(Number(canvas.current!.dataset.value) / 100);
    };
    img.onerror = () => setFailed(true);
    img.src = src;
    return () => { img.onload = img.onerror = null; render.current = null; };
  }, [src, mode]);
  useEffect(() => {
    const id = requestAnimationFrame(() => render.current?.(value / 100));
    return () => cancelAnimationFrame(id);
  }, [value]);

  return (
    <div className="demo-stage">
      <canvas ref={canvas} data-value={value} />
      {mode === 'edges' && <i className="scan-line" style={{ left: value + '%' }} />}
      <input className="demo-scrub" type="range" min="0" max="100" value={value}
        aria-label={labels[mode]} onChange={e => setValue(e.target.valueAsNumber)} />
      <span className="demo-readout">{failed ? 'Image unavailable' : '↔ Drag · ' + labels[mode] + ' ' + value + '%'}</span>
    </div>
  );
}
