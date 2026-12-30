'use client';
import { useEffect, useRef } from 'react';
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
  'esoteric.gif',
];

function Collection() {
  return (
    <div className="hero-gifs" aria-hidden="true">
      {stickers.map((src) => (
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
