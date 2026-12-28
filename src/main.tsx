import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/questrial/400.css";
import "@fontsource/josefin-sans/300.css";
import "@fontsource/josefin-sans/400.css";
import "@fontsource/josefin-sans/500.css";
import "@fontsource/josefin-sans/600.css";
// Los contextos se importan por el alias "@/", igual que en los componentes:
// mezclar ruta relativa y alias hace que Vite cree dos módulos distintos del
// mismo archivo, y entonces el proveedor y quien lo consume no se encuentran.
import "./styles/main.css";
// Hojas por zona, para que varias manos no se pisen dentro de main.css.
import "./styles/ecos-landing.css";
import "./styles/ecos-comisiones.css";
import "./styles/ecos-recomendar.css";
import "./styles/ecos-panel.css";
import "./styles/redes-panel.css";
import "./styles/entregables.css";
import "./styles/tareas.css";
import "./styles/cuaderno.css";
import "./styles/admin-skin.css";
import "./styles/finanzas.css";
import "./styles/links.css";
import "./styles/tarjeta.css";
import "./styles/sesion-reservada.css";
import "./styles/masterclass.css";
import "./styles/academy.css";
import "./styles/marisol.css";
import "./styles/emociones.css";
import App from "@/App";
import { AuthProvider } from "@/contexts/AuthContext";
import { ClubProvider } from "@/contexts/ClubContext";
import { initConsent } from "@/lib/analytics";
import { CurrencyProvider } from "@/contexts/CurrencyContext";

// Consent Mode v2: fija los defaults (denied) y carga GTM si el usuario ya aceptó.
initConsent();

// Tras publicar, una pestaña abierta desde antes pide las páginas de la versión
// vieja, que ya no existen, y la pantalla queda en negro. Se recarga una vez
// para traer la nueva; la marca evita recargar en bucle si el fallo es otro.
window.addEventListener("vite:preloadError", (e) => {
  try {
    const ultima = Number(sessionStorage.getItem("hgg-recarga") ?? 0);
    if (Date.now() - ultima < 30_000) return;
    sessionStorage.setItem("hgg-recarga", String(Date.now()));
  } catch {
    /* sin sessionStorage: se recarga igual */
  }
  e.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ClubProvider>
          <CurrencyProvider>
            <App />
          </CurrencyProvider>
        </ClubProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
