import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { EcosMiembros } from "./miembros";
import { EcosReparto } from "./reparto";
import { EcosClases } from "./clases";
import { EcosBiblioteca } from "./biblioteca";
import { EcosAjustes } from "./ajustes";
import { EcosRetos } from "./retos";
import { EcosReportes } from "./reportes";
import { EcosProfesores } from "./profesores";
import { EcosComisiones } from "./comisiones";
import { EcosPromocion } from "./promocion";
import { EcosAcademy } from "./academy";
import { EcosLifeProbadoras } from "./life-probadoras";

const TABS = [
  { id: "miembros", label: "Miembros" },
  { id: "reparto", label: "Reparto" },
  { id: "clases", label: "Clases" },
  { id: "profesores", label: "Profesores" },
  { id: "biblioteca", label: "Biblioteca" },
  { id: "retos", label: "Retos y XP" },
  { id: "comisiones", label: "Comisiones" },
  { id: "promocion", label: "Promoción" },
  { id: "academy", label: "Academy" },
  { id: "reportes", label: "Reportes" },
  { id: "life", label: "ECOS Life" },
  { id: "ajustes", label: "Ajustes" },
] as const;

type Tab = (typeof TABS)[number]["id"];

export function EcosAdminView() {
  // `?ver=academy` abre esa pestaña (el enlace del correo de aviso).
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === params.get("ver"))?.id ?? "miembros");

  return (
    <div className="adm-page">
      <header className="adm-page-head adm-page-head-row">
        <div>
          <h1>ECOS Business Club</h1>
          <p>Miembros, reparto, calendario, profesores, biblioteca, retos y XP, comisiones, promoción, Academy, reportes y ajustes del club.</p>
        </div>
      </header>

      <div className="adm-ecos-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`adm-ecos-tab${tab === t.id ? " active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "miembros" && <EcosMiembros />}
      {tab === "reparto" && <EcosReparto />}
      {tab === "clases" && <EcosClases />}
      {tab === "profesores" && <EcosProfesores />}
      {tab === "biblioteca" && <EcosBiblioteca />}
      {tab === "retos" && <EcosRetos />}
      {tab === "comisiones" && <EcosComisiones />}
      {tab === "promocion" && <EcosPromocion />}
      {tab === "academy" && <EcosAcademy />}
      {tab === "reportes" && <EcosReportes />}
      {tab === "ajustes" && <EcosAjustes />}
      {tab === "life" && <EcosLifeProbadoras />}
    </div>
  );
}
