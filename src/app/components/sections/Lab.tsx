import Photo from '../Photo';
import { audioPlugins, erosionStudio, unikaupunki } from '../../../lib/portfolio-data';

export default function Lab() {
  return (
    <section id="lab">
      <div className="lab-head gut">
        <h2>Lab</h2>
        <div className="lbl dim">Side projects and experiments.</div>
      </div>

      {([erosionStudio, unikaupunki] as const).map((project) => (
        <article key={project.num} className="entry-x gut">
          <div className="num lbl">{project.num}</div>
          <div className="pair">
            {project.images.map((img) => (
              <Photo key={img.src} image={img} sizes="(max-width: 760px) 100vw, 580px" />
            ))}
          </div>
          <div className="txt">
            <div>
              <h3>{project.title}</h3>
              <div className="lbl dim">{project.meta}</div>
            </div>
            <div>
              <p>{project.body}</p>
              {'chips' in project && (
                <div className="chips">
                  {project.chips.map((c) => (
                    <span key={c} className="chip">
                      {c}
                    </span>
                  ))}
                </div>
              )}
              <div className="lbl dim" style={{ marginBottom: 12 }}>
                {project.tech}
              </div>
              {'links' in project && (
                <div className="links">
                  {project.links.map((l) => (
                    <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                      {l.label} ↗
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </article>
      ))}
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
          <div key={plugin.title} className="plugin pair">
            <Photo image={plugin.image} sizes="(max-width: 760px) 100vw, 580px" />
            <div>
              <h4>{plugin.title}</h4>
              <div className="lbl dim" style={{ marginBottom: 12 }}>
                {plugin.meta}
              </div>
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
        ))}
      </article>
    </section>
  );
}
