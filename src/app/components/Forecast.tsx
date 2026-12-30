import { useEffect, useRef } from 'react';

const forecasts = {
  clear: ['01', 'Clear', 'skies', 'For the first time in years, the sun rose by itself.'],
  storm: ['02', 'Structural', 'rain', 'At 06:12 the last column left the ground.'],
  bloom: ['03', 'Pollen', 'warning', 'By morning, the entire coast could see.'],
} as const;
export type Ending = keyof typeof forecasts;

async function postcard(ending: Ending) {
  const picture = new Image();
  picture.src = '/textures/weather-'+ending+'.jpg';
  await picture.decode();
  const card = document.createElement('canvas');
  card.width = 2048;
  card.height = 1230;
  const g = card.getContext('2d')!;
  const [num, first, last, note] = forecasts[ending];
  g.fillStyle = '#fff9ed';
  g.fillRect(0,0,2048,1230);
  g.drawImage(picture,64,64,1920,960);
  g.fillStyle = '#161731';
  g.font = 'italic 92px "Times New Roman",serif';
  g.fillText('Perfect Weather',64,1160);
  g.font = '24px monospace';
  g.textAlign = 'right';
  g.fillText('FORECAST '+num+'   /   '+first.toUpperCase()+' '+last.toUpperCase()+'   ✦   COLEMAN ROSE',1984,1105);
  g.font = 'italic 38px "Times New Roman",serif';
  g.fillText(note,1984,1160);
  const a = document.createElement('a');
  a.download = 'Perfect Weather '+num+' - '+first+' '+last+'.jpg';
  a.href = card.toDataURL('image/jpeg',.96);
  a.click();
}

export default function Forecast({ ending, found, active, revisit }: {
  ending: Ending; found: Ending[]; active: boolean; revisit: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef({x:-1,y:-1});
  const [num,first,last,note] = forecasts[ending];
  useEffect(() => {
    if (!active || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = canvas.current!;
    const g = c.getContext('2d');
    if (!g) return;
    const resize = new ResizeObserver(() => { c.width = c.clientWidth; c.height = c.clientHeight; });
    resize.observe(c);
    const rain = ending === 'storm', petals = ending === 'bloom';
    const motes = Array.from({length:rain?310:90},()=>({
      x:Math.random(),y:Math.random(),r:Math.random()*.9+.1,
    }));
    let frame = 0;
    let previous = performance.now();
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(50,now-previous)/1000;
      previous = now;
      const {width:w,height:h} = c;
      if (!w || !h || !g) return;
      g.clearRect(0,0,w,h);
      for (const m of motes) {
        const dx = m.x-cursor.current.x, dy = m.y-cursor.current.y;
        const force = Math.max(0,1-Math.hypot(dx,dy)*6);
        m.x = (1+m.x+dt*(dx*force*7+(rain?-.37:.04)*m.r))%1;
        m.y = (1+m.y+dt*(dy*force*7+(rain?1.8:petals?.12:-.055)*m.r))%1;
        g.save();
        g.translate(w*m.x,h*m.y);
        g.rotate(rain?.34:now*.001+60*m.r);
        g.globalAlpha = rain?.18*m.r:.75*m.r;
        g.fillStyle = petals ? (m.r>.6?'#ff8bcd':'#fff9c6') : 'white';
        if (petals) {
          g.beginPath();
          g.ellipse(0,0,7*m.r,3*m.r,0,0,Math.PI*2);
          g.fill();
        } else {
          g.fillRect(-.65,-4*m.r,1.3,(rain?38:8)*m.r);
          if (!rain) g.fillRect(-4*m.r,-.65,8*m.r,1.3);
        }
        g.restore();
      }
    }
    frame = requestAnimationFrame(draw);
    return () => { resize.disconnect(); cancelAnimationFrame(frame); };
  },[active,ending]);

  return (
    <div className="weather-forecast" style={{backgroundImage:'url(/textures/weather-'+ending+'.jpg)'}}
      onPointerMove={e => {
        const r = e.currentTarget.getBoundingClientRect();
        cursor.current = { x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height };
      }}>
      <canvas ref={canvas} aria-hidden />
      <div className="weather-caption">
        <small>Forecast {num} · {found.length} of 3 discovered</small>
        <h2>{first} <em>{last}</em></h2>
        <p role="status">{note}</p>
        <button type="button" onClick={() => postcard(ending)}>Save postcard ↓</button>
        <button type="button" onClick={revisit}>Back to the machine</button>
      </div>
    </div>
  );
}
