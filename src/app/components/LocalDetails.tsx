'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { testimonial } from '../../lib/portfolio-data';

const helsinki = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit',
});

export function HelsinkiTime() {
  const [time, setTime] = useState('');
  useEffect(() => {
    let timer: number;
    function tick() {
      setTime(helsinki.format(new Date()));
      timer = window.setTimeout(tick, 60000 - Date.now() % 60000);
    }
    tick();
    return () => clearTimeout(timer);
  }, []);
  return time && <time dateTime={time} aria-label={'Local time ' + time}> · {time}</time>;
}

export function LuluStamp() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!count) return;
    const timer = setTimeout(() => setCount(0), 3500);
    return () => clearTimeout(timer);
  }, [count]);
  return (
    <button className="b88 lulu-stamp" aria-label="Request Lulu’s approval"
      onClick={() => setCount(n => n + 1)} onBlur={() => setCount(0)}
      onKeyDown={e => { if (e.key === 'Escape') setCount(0); }}>
      LULU<br />APPROVED
      {!!count && <span key={count} role="status">
        <Image src={testimonial.photos[(count - 1) % 2].src} alt="" width={120} height={105} />
        {count === 1 ? 'SHIP IT.' : count === 2 ? 'ONE MORE TREAT.' : 'MERGE CONFLICT.'}
      </span>}
    </button>
  );
}
