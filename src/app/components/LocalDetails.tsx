'use client';

import { useEffect, useState } from 'react';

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
