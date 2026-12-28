import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EpisodioAudio } from "@/lib/podcast-audio";

/**
 * El reproductor del podcast. Vive en el cascarón del panel (ClubLayout), así el
 * audio sigue mientras la persona pasa por otras secciones. Recuerda en el
 * dispositivo por dónde iba en cada episodio.
 */
const CLAVE = "ecos-podcast";
const VELOCIDADES = [1, 1.25, 1.5, 2];
type Guardado = Record<string, { s: number; d: number }>;

function leer(): Guardado {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Guardado; } catch { return {}; }
}
function guardar(id: string, s: number, d: number) {
  try { localStorage.setItem(CLAVE, JSON.stringify({ ...leer(), [id]: { s: Math.floor(s), d: Math.floor(d) } })); } catch { /* sin espacio */ }
}
/** Cuánto se ha oído, de 0 a 1. */
export function oido(id: string): number {
  const g = leer()[id];
  return g?.d ? Math.min(1, g.s / g.d) : 0;
}

export const reloj = (s: number) => {
  const t = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

type Valor = { ep: EpisodioAudio | null; sonando: boolean; tocar: (ep: EpisodioAudio) => void; pausar: () => void };
const Ctx = createContext<Valor>({ ep: null, sonando: false, tocar: () => undefined, pausar: () => undefined });
export const useAudioPodcast = () => useContext(Ctx);

export function AudioPodcast({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [ep, setEp] = useState<EpisodioAudio | null>(null);
  const [sonando, setSonando] = useState(false);
  const [error, setError] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [vel, setVel] = useState(1);
  const actual = useRef<string | null>(null);
  const ultimo = useRef(0);

  const anotar = useCallback(() => {
    const a = ref.current;
    if (a && actual.current && a.duration) guardar(actual.current, a.currentTime, a.duration);
  }, []);
  const seguir = useCallback(() => {
    setError(false);
    ref.current?.play().catch((e: unknown) => { if (!(e instanceof DOMException && e.name === "AbortError")) setError(true); });
  }, []);
  const saltar = useCallback((s: number) => {
    const a = ref.current;
    if (a) a.currentTime = Math.min(a.duration || 0, Math.max(0, a.currentTime + s));
  }, []);

  const tocar = useCallback((e: EpisodioAudio) => {
    const a = ref.current;
    if (!a || !e.audio) return;
    if (actual.current === e.id) { if (a.paused) seguir(); else a.pause(); return; }
    anotar();
    actual.current = e.id;
    setEp(e);
    setT(0);
    setDur(0);
    a.src = e.audio;
    seguir();
  }, [anotar, seguir]);

  function cerrar() {
    const a = ref.current;
    anotar();
    a?.pause();
    a?.removeAttribute("src");
    a?.load();
    actual.current = null;
    setEp(null);
    setError(false);
  }

  function alCargar() {
    const a = ref.current;
    if (!a || !actual.current) return;
    setDur(a.duration);
    a.playbackRate = vel;
    const g = leer()[actual.current];
    // Terminado (o casi): empieza de nuevo.
    if (g && g.s > 5 && g.s < a.duration - 20) a.currentTime = g.s;
  }

  // Los controles de la pantalla bloqueada y de los audífonos.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !ep) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({ title: ep.titulo, artist: "ECOS Podcast", artwork: [{ src: new URL(ep.imagen, window.location.href).href, sizes: "1280x720", type: "image/jpeg" }] });
    const acciones: [MediaSessionAction, () => void][] = [
      ["play", seguir], ["pause", () => ref.current?.pause()], ["seekbackward", () => saltar(-15)], ["seekforward", () => saltar(30)],
    ];
    for (const [k, f] of acciones) { try { ms.setActionHandler(k, f); } catch { /* no soportada */ } }
    return () => {
      ms.metadata = null;
      for (const [k] of acciones) { try { ms.setActionHandler(k, null); } catch { /* no soportada */ } }
    };
  }, [ep, seguir, saltar]);

  const pausar = useCallback(() => ref.current?.pause(), []);
  const valor = useMemo(() => ({ ep, sonando, tocar, pausar }), [ep, sonando, tocar, pausar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      <audio
        ref={ref}
        preload="metadata"
        onPlay={() => setSonando(true)}
        onPause={() => { setSonando(false); anotar(); }}
        onLoadedMetadata={alCargar}
        onTimeUpdate={(e) => {
          const s = e.currentTarget.currentTime;
          setT(s);
          if (Math.abs(s - ultimo.current) >= 5) { ultimo.current = s; anotar(); }
        }}
        onError={() => { if (actual.current) { setError(true); setSonando(false); } }}
      />
      {ep && (
        <section className="pcast-barra" aria-label="Reproductor del podcast">
          <img src={ep.imagen} alt="" />
          <div className="pcast-barra-info">
            <p className="pcast-barra-titulo">{ep.titulo}</p>
            {error ? <p className="pcast-barra-error" role="alert">No se pudo abrir el audio. Revisa tu conexión y toca ▶.</p> : (
              <div className="pcast-barra-tiempo">
                <span>{reloj(t)}</span>
                <input type="range" min={0} max={Math.floor(dur) || 1} value={Math.min(Math.floor(t), Math.floor(dur) || 1)} disabled={!dur} aria-label="Avance del episodio" aria-valuetext={`${reloj(t)} de ${reloj(dur)}`} onChange={(e) => { if (ref.current) ref.current.currentTime = Number(e.target.value); }} />
                <span>{reloj(dur)}</span>
              </div>
            )}
          </div>
          <div className="pcast-barra-botones">
            <button type="button" onClick={() => saltar(-15)} aria-label="Retroceder 15 segundos">−15</button>
            <button type="button" className="pcast-play" onClick={() => tocar(ep)} aria-label={sonando ? "Pausar" : "Reproducir"}>{sonando ? "❚❚" : "▶"}</button>
            <button type="button" onClick={() => saltar(30)} aria-label="Adelantar 30 segundos">+30</button>
            <button type="button" onClick={() => { const v = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length]; setVel(v); if (ref.current) ref.current.playbackRate = v; }} aria-label={`Velocidad ${vel}`}>{vel}×</button>
            <button type="button" onClick={cerrar} aria-label="Cerrar el reproductor">✕</button>
          </div>
        </section>
      )}
    </Ctx.Provider>
  );
}
