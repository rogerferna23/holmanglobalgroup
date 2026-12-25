import { useEffect, useState, type FormEvent } from "react";
import { CookieBanner } from "@/components/cookie-banner";
import { SelloAcademy } from "@/components/sello-academy";
import { trackEvent } from "@/lib/analytics";
import { AREAS, unirseListaAcademy } from "@/lib/academy";

/**
 * `/academy` — ECOS Academy, en «Próximamente» desde el 24 dic 2026: todavía no
 * hay certificaciones, fechas ni precios, así que aquí no se promete nada de eso.
 * Solo el sello, de qué va y un formulario corto para avisar cuando abra.
 *
 * Enlazada en el menú (ECOS) desde el 25 dic 2026; fuera del sitemap y con noindex
 * (scripts/seo-routes.mjs). La versión larga (Certificación Coach M2H2, con
 * temario y diploma) quedó en el historial de git, commit a8f40c2.
 */

function Lista({ id }: { id: string }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [busy, setBusy] = useState(false);
  const [listo, setListo] = useState<null | "nuevo" | "ya">(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (whatsapp.replace(/\D/g, "").length < 8) {
      setError("Escribe tu WhatsApp con el código de país, por ejemplo +57 300 000 0000.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ya = await unirseListaAcademy({ nombre, email, whatsapp });
      trackEvent("academy_lista");
      setListo(ya ? "ya" : "nuevo");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos anotarte. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  if (listo) {
    return (
      <div className="ac-listo" role="status">
        <span className="sr-check" aria-hidden>
          <svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <h2>{listo === "ya" ? "Ya te teníamos anotado" : "Listo, te avisamos"}</h2>
        <p>
          Cuando ECOS Academy abra te escribimos a <strong>{email}</strong> o por WhatsApp.
        </p>
      </div>
    );
  }

  return (
    <form id={id} className="mc-form ac-form" onSubmit={onSubmit}>
      <input aria-label="Tu nombre" placeholder="Tu nombre" type="text" autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} disabled={busy} />
      <input aria-label="Correo" placeholder="Tu correo" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={busy} />
      <input aria-label="WhatsApp con código de país" placeholder="WhatsApp (con código de país, ej. +57)" type="tel" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required disabled={busy} />
      {error && <p className="mc-error">{error}</p>}
      <button type="submit" className="ag-btn mc-enviar" disabled={busy}>
        {busy ? "Anotando…" : "Avísame cuando abra"}
      </button>
      <p className="mc-legal">Solo te escribimos para contarte cuando abra.</p>
    </form>
  );
}

export default function Academy() {
  useEffect(() => {
    document.title = "ECOS Academy · Próximamente";
  }, []);

  return (
    <main className="sr ac">
      <div className="sr-glow" aria-hidden />

      <header className="sr-marca">
        <img src="/marca/logo-h-claro.png" alt="" width={36} height={36} />
        <span>Holman Global Group</span>
      </header>

      <section className="ac-pronto">
        <SelloAcademy size={168} className="ac-sello" />
        <p className="sr-eyebrow">Próximamente</p>
        <h1>ECOS Academy</h1>
        <p className="sr-lede">
          Estamos preparando formaciones prácticas para que vivas de lo que sabes hacer. Déjanos tus datos y te
          avisamos cuando abra la primera.
        </p>
        <ul className="ac-areas">
          {AREAS.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <Lista id="lista" />
      </section>

      <footer className="sr-pie">
        <a href="/">holmanglobalgroup.com</a>
      </footer>
      <CookieBanner />
    </main>
  );
}
