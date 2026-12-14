import Image from 'next/image';
import { archive, audioPlugins, erosionStudio, holoShader } from '../../../lib/portfolio-data';

export default function Lab() {
  return (
    <section id="lab">
      <div className="lab-head gut">
        <h2>Lab</h2>
        <div className="lbl dim">Side projects and experiments.</div>
      </div>

      <article className="entry-x gut">
        <div className="num lbl">{erosionStudio.num}</div>
        <div className="pair">
          {erosionStudio.images.map((img) => (
            <div key={img.src} className="plane" data-fx-plane={img.src} role="img" aria-label={img.alt}>
              <Image className="fallback" src={img.src} alt="" fill sizes="(max-width: 760px) 100vw, 580px" />
            </div>
          ))}
        </div>
        <div className="txt">
          <div>
            <h3>{erosionStudio.title}</h3>
            <div className="lbl dim">{erosionStudio.meta}</div>
          </div>
          <div>
            <p>{erosionStudio.body}</p>
            <div className="chips">
              {erosionStudio.chips.map((c) => (
                <span key={c} className="chip">
                  {c}
                </span>
              ))}
            </div>
            <div className="lbl dim" style={{ marginBottom: 12 }}>
              {erosionStudio.tech}
            </div>
            <div className="links">
              {erosionStudio.links.map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                  {l.label} ↗
                </a>
              ))}
            </div>
          </div>
        </div>
      </article>

      <article className="entry-x gut">
        <div className="num lbl">{holoShader.num}</div>
        <div
          className="plane specimen"
          data-fx-specimen=""
          role="img"
          aria-label="A torus knot and two bubbles in the holographic thin-film shader"
        />
        <div className="txt">
          <div>
            <h3>{holoShader.title}</h3>
            <div className="lbl dim">{holoShader.meta}</div>
          </div>
          <div>
            {holoShader.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <div className="lbl dim">{holoShader.tech}</div>
          </div>
        </div>
      </article>

      <article className="entry-x gut">
        <div className="num lbl">{audioPlugins.num}</div>
        <div className="txt">
          <div>
            <h3>{audioPlugins.title}</h3>
            <div className="lbl dim">{audioPlugins.meta}</div>
          </div>
          <div>
            <p>{audioPlugins.intro}</p>
            <div className="lbl dim">{audioPlugins.tech}</div>
          </div>
        </div>

        {audioPlugins.plugins.map((plugin) => (
          <div key={plugin.title} className="plugin">
            <div className="pair">
              {plugin.images.map((img) => (
                <div key={img.src} className="plane" data-fx-plane={img.src} role="img" aria-label={img.alt}>
                  <Image className="fallback" src={img.src} alt="" fill sizes="(max-width: 760px) 100vw, 580px" />
                </div>
              ))}
            </div>
            <div className="txt">
              <div>
                <h4>{plugin.title}</h4>
                <div className="lbl dim">{plugin.meta}</div>
              </div>
              <div>
                {plugin.body.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <div className="chips">
                  {plugin.chips.map((c) => (
                    <span key={c} className="chip">
                      {c}
                    </span>
                  ))}
                </div>
                <div className="row" style={{ marginBottom: 14 }} aria-label={`Download ${plugin.title}`}>
                  {plugin.downloads.map((d) => (
                    <a key={d.href} className="btn" href={d.href}>
                      {d.label} ↓
                    </a>
                  ))}
                </div>
                <div className="links">
                  {plugin.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                      {l.label} ↗
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
      </article>

      <div className="archive gut">
        <div className="lbl dim">Archive</div>
        {archive.map((a) => (
          <a key={a.href} className="arow" href={a.href} target="_blank" rel="noopener noreferrer">
            <span>{a.title}</span>
            <span>{a.desc}</span>
            <span>{a.tech}</span>
            <span aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
    </section>
  );
}
