import { useEffect, useState } from "react";
import { BibliotecaTabs } from "@/club/BibliotecaTabs";
import { oido, useAudioPodcast } from "@/club/AudioPodcast";
import { fechaLarga } from "@/lib/podcast";
import { cargarEpisodios, type EpisodioAudio } from "@/lib/podcast-audio";

/** ECOS Podcast dentro del panel. Abierto para toda cuenta, también el Básico. */
export default function PodcastClub() {
  const [eps, setEps] = useState<EpisodioAudio[] | null>(null);
  const { ep: actual, sonando, tocar, pausar } = useAudioPodcast();

  useEffect(() => {
    let vivo = true;
    void cargarEpisodios().then((l) => { if (vivo) setEps(l); });
    return () => { vivo = false; };
  }, []);

  return (
    <div className="club-page">
      <header className="club-page-head">
        <p className="club-eyebrow">Aprender</p>
        <h1>ECOS Podcast</h1>
        <p className="club-page-sub">Conversaciones con Holman e Ingrid para vivir de aquello que amas. Hay episodios nuevos cada semana.</p>
        <BibliotecaTabs />
      </header>

      {!eps ? <p className="club-muted">Cargando…</p> : (
        <ul className="pcast-lista">
          {eps.map((e, i) => {
            const activo = actual?.id === e.id;
            const suena = activo && sonando;
            const parte = oido(e.id);
            return (
              <li key={e.id} className={`pcast-ep${activo ? " is-activo" : ""}`}>
                <img src={e.imagen} alt="" loading={i > 3 ? "lazy" : undefined} />
                <div className="pcast-ep-info">
                  <p className="pcast-ep-meta">{i === 0 ? "Nuevo · " : ""}{fechaLarga(e.fecha)} · {e.minutos} min{parte > 0.95 ? " · Escuchado ✓" : ""}</p>
                  <h2>{e.titulo}</h2>
                  <p className="pcast-ep-resumen">{e.resumen}</p>
                  {parte > 0.01 && parte <= 0.95 && <span className="pcast-ep-avance" aria-hidden="true"><span style={{ width: `${parte * 100}%` }} /></span>}
                  <div className="pcast-ep-acciones">
                    {e.audio && <button type="button" className="club-btn small" onClick={() => tocar(e)} aria-label={`${suena ? "Pausar" : "Escuchar"}: ${e.titulo}`}>{suena ? "Pausar" : parte > 0.01 && parte <= 0.95 ? "Seguir" : "Escuchar"}</button>}
                    {e.youtube && <a className="club-link" href={`https://www.youtube.com/watch?v=${e.youtube}`} target="_blank" rel="noopener noreferrer" onClick={pausar}>Ver el video</a>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
