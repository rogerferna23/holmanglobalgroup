import { EPISODIOS, PODCAST_PORTADA, publicados } from "@/lib/podcast";

/**
 * Los episodios para oír dentro del panel. El audio sale del canal (RSS) que
 * alimenta Spotify y Apple: un episodio nuevo aparece solo, sin sacar otra
 * versión de la app. La imagen, el resumen y el video se toman de EPISODIOS por
 * la fecha de estreno; si el canal no responde, quedan los de EPISODIOS.
 */
const RSS = "https://anchor.fm/s/117eaef80/podcast/rss";

export type EpisodioAudio = {
  id: string;
  titulo: string;
  fecha: string;
  minutos: number;
  resumen: string;
  imagen: string;
  audio?: string;
  youtube?: string;
};

const delSitio = (): EpisodioAudio[] =>
  publicados().map((e) => ({ id: e.fecha, titulo: e.titulo, fecha: e.fecha, minutos: e.minutos, resumen: e.resumen, imagen: e.imagen ?? PODCAST_PORTADA, youtube: e.youtube }));

const textoPlano = (html: string) =>
  (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();

/** «00:39:32», «39:32» o segundos. */
function aMinutos(d: string): number {
  return Math.max(1, Math.round(d.split(":").reduce((t, n) => t * 60 + (Number(n) || 0), 0) / 60));
}

/** La fecha del estreno en Colombia, como en EPISODIOS. */
const fechaBogota = (pub: string) => new Date(pub).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });

export function leerCanal(xml: string): EpisodioAudio[] {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("El canal del podcast no se pudo leer");
  const campo = (it: Element, n: string) => it.getElementsByTagName(n)[0]?.textContent?.trim() ?? "";
  return [...doc.querySelectorAll("item")].flatMap((it) => {
    const audio = it.querySelector("enclosure")?.getAttribute("url") ?? "";
    const pub = campo(it, "pubDate");
    if (!audio.startsWith("https://") || Number.isNaN(Date.parse(pub))) return [];
    const fecha = fechaBogota(pub);
    const e = EPISODIOS.find((x) => x.fecha === fecha);
    const resumen = textoPlano(campo(it, "description"));
    return [{
      id: fecha,
      titulo: e?.titulo ?? campo(it, "title"),
      fecha,
      minutos: aMinutos(campo(it, "itunes:duration")),
      resumen: e?.resumen ?? (resumen.length > 280 ? `${resumen.slice(0, 277)}…` : resumen),
      imagen: e?.imagen ?? PODCAST_PORTADA,
      audio,
      youtube: e?.youtube,
    }];
  });
}

export async function cargarEpisodios(): Promise<EpisodioAudio[]> {
  const base = delSitio();
  try {
    const r = await fetch(RSS, { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw new Error(String(r.status));
    const canal = leerCanal(await r.text());
    const con = new Set(canal.map((e) => e.id));
    return [...canal, ...base.filter((e) => !con.has(e.id))].sort((a, b) => b.fecha.localeCompare(a.fecha));
  } catch {
    return base;
  }
}
