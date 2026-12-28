import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { CookieBanner } from "./cookie-banner";
import { medirRuta, trackEvent } from "@/lib/analytics";
import { ADMIN, AGENDAR, CLUB, OFERTA, SESION } from "@/lib/routes";

/** Lo privado no se mide: la Torre, el panel, la vista previa y las páginas con un código personal. */
const PRIVADAS = [ADMIN.home, CLUB.panel, CLUB.activar, CLUB.clave, "/ecos/preview", "/rpg", "/dev", `${AGENDAR}/cancelar`, `${AGENDAR}/cambiar`];
const esPrivada = (ruta: string) => PRIVADAS.some((p) => ruta === p || ruta.startsWith(`${p}/`));
/** Páginas públicas sin el marco del sitio y sin aviso de cookies propio. */
const CON_AVISO: string[] = [AGENDAR, SESION, OFERTA, CLUB.entrar];

/**
 * Va una sola vez, en App: cubre también las páginas sueltas (/links, /tarjeta,
 * /cursos, /agendar, /masterclass). Carga la medición donde corresponde, reporta
 * los clics a WhatsApp y muestra el aviso de cookies en las páginas que no lo
 * traen. No hace nada hasta que la persona da su consentimiento.
 */
export function AnalyticsTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!esPrivada(pathname)) medirRuta();
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      const link = el?.closest<HTMLAnchorElement>(
        'a[href*="wa.me"], a[href*="api.whatsapp.com"]'
      );
      if (link && !esPrivada(window.location.pathname)) trackEvent("whatsapp_click", { link_url: link.href });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return CON_AVISO.includes(pathname) ? <CookieBanner /> : null;
}
