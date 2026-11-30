import { useEffect, useState, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { CookieBanner } from "@/components/cookie-banner";
import { InstagramIcon, PodcastIcon, SpotifyIcon, WhatsAppIcon, YoutubeIcon } from "@/components/icons";
import { trackEvent } from "@/lib/analytics";
import { guardarReferido, leerReferido } from "@/lib/referido";
import { CLUB } from "@/lib/routes";
import { tarjetaDe, urlTarjeta, type Tarjeta as TarjetaDatos } from "@/lib/tarjetas";
import NoEncontrada from "@/pages/NoEncontrada";

/**
 * `/tarjeta/:slug` — la tarjeta digital de presentación del equipo de HGG
 * (reemplaza a HiHello). Los datos viven en src/content/tarjetas.json.
 *
 * Lo que hace en una pantalla de celular:
 *  - Guardar contacto: abre el .vcf estático con foto (lo arma
 *    scripts/generar-tarjetas.mjs), que el celular ofrece guardar de una vez.
 *  - WhatsApp, llamar, correo y sitio con un toque.
 *  - Compartir: el menú nativo del celular (o copia el enlace).
 *  - Código QR a pantalla completa para que la otra persona lo escanee en
 *    persona. La librería se carga solo al abrirlo.
 *
 * Los enlaces al sitio llevan utm_source=tarjeta para ver en la analítica
 * cuánta gente llega desde aquí.
 */

const UTM = "utm_source=tarjeta&utm_medium=referral";

export default function Tarjeta() {
  const { slug = "" } = useParams();
  const t = tarjetaDe(slug);
  if (!t) return <NoEncontrada />;
  return <TarjetaVista t={t} />;
}

function TarjetaVista({ t }: { t: TarjetaDatos }) {
  const [qr, setQr] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const nombre = `${t.nombre} ${t.apellido}`;
  const url = urlTarjeta(t.slug);
  const waHola = `https://wa.me/${t.whatsapp}?text=${encodeURIComponent(`Hola ${t.nombre}, vi tu tarjeta digital.`)}`;
  const waClaridad = `https://wa.me/${t.whatsapp}?text=${encodeURIComponent("Hola, quiero agendar mi Sesión de Claridad.")}`;

  useEffect(() => {
    document.title = `${nombre} · ${t.empresa}`;
    // Quien llega por la tarjeta de un embajador sin traer otro código queda con el suyo.
    if (t.referido && !leerReferido()) guardarReferido(t.referido);
  }, [nombre, t.empresa, t.referido]);

  const evento = (accion: string) => trackEvent("tarjeta_click", { tarjeta: t.slug, accion });

  async function compartir() {
    evento("compartir");
    const datos = { title: `${nombre} · ${t.empresa}`, text: `${nombre} — ${t.cargo}`, url };
    if (navigator.share) {
      try {
        await navigator.share(datos);
      } catch {
        /* la persona cerró el menú */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setQr(true);
    }
  }

  const acciones: { id: string; label: string; href: string; icono: ReactNode; externo?: boolean }[] = [
    { id: "whatsapp", label: "WhatsApp", href: waHola, icono: <WhatsAppIcon width={22} height={22} />, externo: true },
    { id: "llamar", label: "Llamar", href: `tel:${t.telefono}`, icono: <IconoTel /> },
    { id: "correo", label: "Correo", href: `mailto:${t.email}`, icono: <IconoCorreo /> },
    { id: "web", label: "Sitio web", href: `${t.web}/?${UTM}`, icono: <IconoWeb />, externo: true },
  ];

  return (
    <main className="tj">
      <article className="tj-card">
        {/* --- Foto con la curva dorada ---------------------------------- */}
        <header className="tj-hero">
          <img className="tj-foto" src={t.foto} alt={nombre} width={1086} height={1448} style={t.fotoPosicion ? { objectPosition: t.fotoPosicion } : undefined} />
          <div className="tj-hero-sombra" aria-hidden />
          <div className="tj-top">
            <a className="tj-logo" href={`${t.web}/?${UTM}`} aria-label={t.empresa}>
              <img src="/logo-h.png" alt="" width={28} height={28} />
            </a>
            <div className="tj-top-acciones">
              <button type="button" className="tj-redondo" onClick={() => { evento("qr"); setQr(true); }} aria-label="Mostrar código QR">
                <IconoQr />
              </button>
              <button type="button" className="tj-redondo" onClick={compartir} aria-label="Compartir tarjeta">
                <IconoCompartir />
              </button>
            </div>
          </div>
          <svg className="tj-ola" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden>
            <path d="M0 38 C 90 70, 190 6, 400 28 L400 70 L0 70 Z" fill="var(--tj-fondo)" />
            <path d="M0 38 C 90 70, 190 6, 400 28" fill="none" stroke="url(#tj-oro)" strokeWidth="1.6" />
            <defs>
              <linearGradient id="tj-oro" x1="0" x2="1">
                <stop offset="0" stopColor="#F0B800" stopOpacity="0" />
                <stop offset="0.35" stopColor="#F0B800" />
                <stop offset="1" stopColor="#F5D774" stopOpacity="0.6" />
              </linearGradient>
            </defs>
          </svg>
        </header>

        {/* --- Quién es --------------------------------------------------- */}
        <section className="tj-id">
          <p className="tj-eyebrow">{t.empresa}</p>
          <h1 className="tj-nombre">{nombre}</h1>
          <p className="tj-cargo">{t.cargo}</p>
          {t.rol && <p className="tj-rol">{t.rol} · Corazón de Elefante</p>}
        </section>

        <nav className="tj-acciones" aria-label="Contactar">
          {acciones.map((a) => (
            <a
              key={a.id}
              className="tj-accion"
              href={a.href}
              {...(a.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              onClick={() => evento(a.id)}
            >
              <span className="tj-accion-icono">{a.icono}</span>
              <span>{a.label}</span>
            </a>
          ))}
        </nav>

        <section className="tj-sobre">
          <p className="tj-lema">
            {t.lema} <span>{t.lemaDorado}</span>
          </p>
          <p className="tj-bio">{t.bio}</p>
        </section>

        {/* --- Datos (tocar = actuar) ------------------------------------ */}
        <ul className="tj-datos">
          <li>
            <a href={`tel:${t.telefono}`} onClick={() => evento("llamar")}>
              <IconoTel />
              <span><small>Celular y WhatsApp</small>{t.telefonoVisible}</span>
            </a>
          </li>
          <li>
            <a href={`mailto:${t.email}`} onClick={() => evento("correo")}>
              <IconoCorreo />
              <span><small>Correo</small>{t.email}</span>
            </a>
          </li>
          <li>
            <a href={`${t.web}/?${UTM}`} target="_blank" rel="noopener noreferrer" onClick={() => evento("web")}>
              <IconoWeb />
              <span><small>Sitio web</small>{t.web.replace(/^https?:\/\//, "")}</span>
            </a>
          </li>
        </ul>

        {/* --- Puertas: la Sesión de Claridad primero ---------------------- */}
        <div className="tj-puertas">
          <a className="tj-puerta is-main" href={waClaridad} target="_blank" rel="noopener noreferrer" onClick={() => evento("claridad")}>
            <span className="tj-puerta-icono"><img src="/logo-h.png" alt="" width={40} height={40} /></span>
            <span className="tj-puerta-texto">
              <em>De regalo</em>
              <strong>Sesión de Claridad</strong>
              <span>{t.claridad ?? "1 a 1 conmigo o con alguien de mi equipo, para encontrar tu siguiente paso."}</span>
            </span>
            <span className="tj-flecha" aria-hidden>→</span>
          </a>
          <a className="tj-puerta" href={`${CLUB.landing}?${UTM}`} onClick={() => evento("ecos")}>
            <span className="tj-puerta-icono"><img src="/ecos-placa.png" alt="" width={40} height={40} /></span>
            <span className="tj-puerta-texto">
              <strong>ECOS Business Club</strong>
              <span>Clases en vivo de ventas, marketing y oratoria, en comunidad.</span>
            </span>
            <span className="tj-flecha" aria-hidden>→</span>
          </a>
          {t.redes.youtube && (
            <a className="tj-puerta" href={t.redes.youtube} target="_blank" rel="noopener noreferrer" onClick={() => evento("podcast")}>
              <span className="tj-puerta-icono"><PodcastIcon width={22} height={22} /></span>
              <span className="tj-puerta-texto">
                <strong>ECOS Podcast</strong>
                <span>Conversaciones para vivir de aquello que amas.</span>
              </span>
              <span className="tj-flecha" aria-hidden>→</span>
            </a>
          )}
        </div>

        <footer className="tj-pie">
          <div className="tj-redes">
            {t.redes.instagram && (
              <a href={t.redes.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" onClick={() => evento("instagram")}><InstagramIcon width={20} height={20} /></a>
            )}
            {t.redes.youtube && (
              <a href={t.redes.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube" onClick={() => evento("youtube")}><YoutubeIcon width={20} height={20} /></a>
            )}
            {t.redes.spotify && (
              <a href={t.redes.spotify} target="_blank" rel="noopener noreferrer" aria-label="Spotify" onClick={() => evento("spotify")}><SpotifyIcon width={20} height={20} /></a>
            )}
          </div>
          <img className="tj-elefante" src="/logo-elefante.png" alt="" width={44} height={44} />
          <p>{t.empresa} LLC</p>
        </footer>
      </article>

      {/* --- Barra fija: guardar contacto -------------------------------- */}
      <div className="tj-barra">
        <a className="tj-guardar" href={`/tarjeta/${t.slug}.vcf`} download={`${nombre}.vcf`} onClick={() => evento("guardar")}>
          <IconoGuardar />
          Guardar contacto
        </a>
        <button type="button" className="tj-compartir" onClick={compartir} aria-label="Compartir tarjeta">
          <IconoCompartir />
        </button>
      </div>
      {copiado && <p className="tj-aviso" role="status">Enlace copiado</p>}

      {qr && <ModalQr url={url} nombre={nombre} onClose={() => setQr(false)} />}
      <CookieBanner />
    </main>
  );
}

/** El QR a pantalla completa, para escanearlo en persona. */
function ModalQr({ url, nombre, onClose }: { url: string; nombre: string; onClose: () => void }) {
  const [svg, setSvg] = useState("");

  useEffect(() => {
    let vivo = true;
    import("qrcode").then((QR) =>
      QR.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 0, color: { dark: "#0B1016", light: "#FFFFFF" } }).then((s) => {
        if (vivo) setSvg(s);
      })
    );
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      vivo = false;
      window.removeEventListener("keydown", esc);
    };
  }, [url, onClose]);

  return (
    <div className="tj-modal" role="dialog" aria-modal="true" aria-label="Código QR de la tarjeta" onClick={onClose}>
      <div className="tj-modal-caja" onClick={(e) => e.stopPropagation()}>
        <p className="tj-eyebrow">Escanea para guardar</p>
        <h2>{nombre}</h2>
        <div className="tj-qr">
          {svg ? <div className="tj-qr-svg" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="tj-qr-cargando" />}
          <img className="tj-qr-logo" src="/logo-h.png" alt="" width={56} height={56} />
        </div>
        <p className="tj-qr-url">{url.replace(/^https?:\/\//, "")}</p>
        <button type="button" className="tj-modal-cerrar" onClick={onClose}>Cerrar</button>
      </div>
    </div>
  );
}

/* --- Íconos propios (trazo fino, como el resto del sitio) --------------- */
const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function IconoTel() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo}>
      <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}
function IconoCorreo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}
function IconoWeb() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}
function IconoCompartir() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo}>
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}
function IconoQr() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo}>
      <rect x="3.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="14.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="3.5" y="14.5" width="6" height="6" rx="1" />
      <path d="M14.5 14.5h2.5v2.5M20.5 14.5v.01M14.5 20.5h.01M17.5 20.5h3v-3" />
    </svg>
  );
}
function IconoGuardar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...trazo} strokeWidth={1.9}>
      <circle cx="10" cy="8" r="4" />
      <path d="M3 20a7 7 0 0 1 12-4.9M19 14v6M16 17h6" />
    </svg>
  );
}
