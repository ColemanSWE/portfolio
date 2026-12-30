'use client';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import './hero.css';
import { HelsinkiTime } from '../LocalDetails';
import Image from 'next/image';
import { person } from '../../../lib/portfolio-data';
import { mountAmulet } from './amulet';

const stickers = [
  'chrome-glitter.gif',
  'blue-aesthetic.gif',
  'skeleton.gif',
  'meadow.webp',
  'computer-kisser.gif',
  'softwaretitle.gif',
  'esoteric.gif',
  'computer.gif',
  'technology-smiley.gif',
  'viruswarning.jpg',
  'iLoveProgramming.gif',
  'bah.gif',
];
const defaults = stickers.slice(0, 3);
// Honor selections made before the picker was retired.
const key = 'hybrid-gifs-v1';
function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener('storage', notify);
  };
}
function read() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function decode(value: string | null): string[] {
  try {
    const list = JSON.parse(value ?? 'null');
    if (Array.isArray(list)) return list.filter((v) => stickers.includes(v));
  } catch {}
  return defaults;
}
function Collection() {
  const value = useSyncExternalStore(subscribe, read, () => null);
  const active = decode(value);
  return (
    <div className="hero-gifs" aria-hidden="true">
      {active.map((src) => (
        <Image
          unoptimized
          key={src}
          src={'/images/' + src}
          width={160}
          height={140}
          alt=""
        />
      ))}
    </div>
  );
}
export default function Hero() {
  const charm = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = charm.current!;
    return mountAmulet(el.querySelector('canvas'), el);
  }, []);
  return (
    <section id="hero" className="heaven">
      <h1>
        Coleman <i>Rose</i>
      </h1>
      <div ref={charm} className="amulet" aria-hidden="true">
        <canvas />
      </div>
      <div className="heaven-base">
        <div>
          {person.role}
          <br />
          {person.location}
          <HelsinkiTime />
        </div>
        <div>
          Online since 2019
          <br />
          <a href="#lab">Browse the lab ↓</a>
        </div>
      </div>
      <Collection />
    </section>
  );
}
