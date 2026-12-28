import PodcastClub from "@/club/pages/PodcastClub";
import { Link, Navigate, Route, Routes } from "react-router-dom";
import LifeApp from "@/life/LifeApp";
import { ClubContext } from "@/contexts/ClubContext";
import { ClubMockContext } from "@/lib/club-store";
import { AdminEcosMockContext } from "@/lib/ecos-admin-store";
import ClubLayout from "@/club/ClubLayout";
import Inicio from "@/club/pages/Inicio";
import Clases from "@/club/pages/Clases";
import MisClases from "@/club/pages/MisClases";
import Grabaciones from "@/club/pages/Grabaciones";
import Material from "@/club/pages/Material";
import MaterialPromo from "@/club/pages/MaterialPromo";
import Cursos from "@/club/pages/Cursos";
import Comunidad from "@/club/pages/Comunidad";
import Referidos from "@/club/pages/Referidos";
import Recomendar from "@/club/pages/Recomendar";
import MisContactos from "@/club/pages/MisContactos";
import { ContactosEmbajadorMockContext } from "@/lib/embajador-contactos";
import Catalogo from "@/club/pages/Catalogo";
import Cuenta from "@/club/pages/Cuenta";
import Yo from "@/club/pages/Yo";
import { MembresiaInactiva } from "@/club/MembresiaInactiva";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminTopbar } from "@/components/admin/topbar";
import { EcosAdminView } from "@/components/admin/ecos";
import { ADMIN_MOCK, APUNTES_MOCK, CLUB_CTX, CLUB_MOCK, CONTACTOS_EMBAJADOR_MOCK, CONTACTOS_MOCK, PROCESO_ADMIN_MOCK, PROCESO_MARCA_MOCK, PROCESO_MOCK, PROCESO_VACIO, REDES_MOCK, entregablesMock } from "./ecos-preview-data";
import { RedesMockContext } from "@/lib/redes-cliente";
import MisClientes from "@/club/pages/MisClientes";
import { ContactosMockContext } from "@/lib/contactos";
import { ProcesoMockContext } from "@/lib/proceso";
import Proceso from "@/club/pages/Proceso";
import { EntregablesMockContext } from "@/lib/entregables";
import { SesionesView } from "@/components/admin/sesiones-view";
import { ApuntesMockContext } from "@/lib/apuntes";
import { ClientesView } from "@/components/admin/clientes-view";
import { CorreosView } from "@/components/admin/correos-view";
import { DashboardView } from "@/components/admin/dashboard-view";
import { CorreosMockContext } from "@/lib/correos";
import { correosMock } from "./correos-preview-data";
import { FinanzasView } from "@/components/admin/finanzas-view";
import { FinanzasMockContext } from "@/lib/finanzas";
import { FINANZAS_MOCK } from "./finanzas-preview-data";
import { AgendaView } from "@/components/admin/agenda-view";
import { AgendaMockContext, AnfitrionMockContext } from "@/lib/agenda";
import { AGENDA_MOCK, SOL_MOCK, ZACK_MOCK } from "./agenda-preview-data";
import MiAgenda from "@/club/pages/MiAgenda";
import TareasClub from "@/club/pages/Tareas";
import { TareasTablero } from "@/components/tareas-tablero";
import { TareasMockContext } from "@/lib/tareas";
import { TAREAS_MOCK } from "./tareas-preview-data";


/** En el panel de Sol, la cuenta de ejemplo es la de ella en el tablero. */
const TAREAS_SOL = { ...TAREAS_MOCK, equipo: [{ email: CLUB_CTX.member?.email ?? "sol@ejemplo.com", nombre: "Sol", created_at: TAREAS_MOCK.equipo[0].created_at }] };

/** Un solo juego de entregables de ejemplo: lo que anota la clienta lo ve la Torre. */
const ENTREGABLES_MOCK = entregablesMock();
/**
 * Vista previa de desarrollo: las pantallas REALES del club y de la sección
 * ECOS del admin, alimentadas con datos de ejemplo. Solo se monta con
 * `import.meta.env.DEV`; el build de producción no la incluye.
 *
 *   /ecos/preview          → panel del miembro (Holman, fundador, 3 meses)
 *   /ecos/preview/admin    → sección ECOS del panel de administración
 *   /ecos/preview/activar  → lo que ve quien creó su cuenta y no ha activado
 *   /ecos/preview/prueba   → el panel de quien está en su mes gratis (con el aviso)
 *   /ecos/preview/bloqueado → el plan gratis: clases de regalo + grupo, lo demás con candado
 *   /ecos/preview/basico    → Básico desde la masterclass: lo mismo + «Activa tus 7 días VIP»
 *   /ecos/preview/afiliado/negocio → afiliado que cobra en todas (no paga el club): Negocio abierto
 *   /ecos/preview/proceso   → «Mi progreso» de un cliente de Sentido
 *   /ecos/preview/sin-proceso/proceso → «Mi progreso» con candado (miembro sin programa)
 *   /ecos/preview/negocio/contactos → «Mis contactos» del embajador (su CRM)
 *   /ecos/preview/clientes  → Torre → Clientes (resumen por línea, equipo y redes)
 *   /ecos/preview/marca/proceso → «Mi progreso» de una clienta de Marca con «Tus redes»
 *   /ecos/preview/sol/equipo → «Mis clientes» de Sol (redes de sus clientes)
 *   /ecos/preview/correos   → Torre → Correos (sin Resend)
 *   /ecos/preview/torre     → portada del panel (Dashboard)
 *   /ecos/preview/finanzas  → Torre → Finanzas (datos de ejemplo, sin Supabase)
 *   /ecos/preview/agenda    → Torre → Agenda con el equipo (Holman y Zack)
 *   /ecos/preview/zack/agenda → «Mi agenda» de Zack en su panel
 *   /ecos/preview/sol/agenda → «Mi agenda» de Sol (citas conjuntas con Holman)
 *   /ecos/preview/sesiones  → Torre → Clientes → Sesiones (cuaderno e historial por persona)
 *   /ecos/preview/tareas    → Torre → Clientes → Pendientes (tablero del equipo)
 *   /ecos/preview/sol/tareas → «Pendientes del equipo» en el panel de Sol
 */
// El mismo miembro de ejemplo, pero registrado y sin activar, en su mes gratis.
const CLUB_PRUEBA = CLUB_CTX.member
  ? { ...CLUB_CTX, member: { ...CLUB_CTX.member, status: "pendiente" as const, founder: true, teacher: false, cortesia: false } }
  : CLUB_CTX;

// Prueba de 14 días (sin cupo de fundador o pasado octubre): le quedan 9.
const CLUB_PRUEBA_14 = CLUB_CTX.member
  ? { ...CLUB_CTX, member: { ...CLUB_CTX.member, status: "pendiente" as const, founder: false, teacher: false, cortesia: false, prueba_hasta: new Date(Date.now() + 9 * 86400000).toISOString() } }
  : CLUB_CTX;

// Su prueba ya terminó y no activó: todo con candado.
const CLUB_BLOQUEADO = CLUB_CTX.member
  ? { ...CLUB_CTX, member: { ...CLUB_CTX.member, status: "pendiente" as const, founder: false, teacher: false, cortesia: false, prueba_hasta: "2026-09-20T12:00:00Z" } }
  : CLUB_CTX;
// Básico desde la masterclass (dic 2026): sin prueba usada, con los 7 días VIP guardados.
const CLUB_BASICO = CLUB_CTX.member
  ? { ...CLUB_CTX, member: { ...CLUB_CTX.member, status: "pendiente" as const, founder: false, teacher: false, cortesia: false, prueba_hasta: null, prueba_guardada: true, stripe_subscription_id: null } }
  : CLUB_CTX;
// Afiliado aprobado con «todas» (dic 2026, p. ej. Andrea con DelegaWork): Básico + Negocio abierto.
const CLUB_AFILIADO = { ...CLUB_BASICO, afiliado: true, afiliadoTodas: true };

// Plan gratis: lo que dejaría pasar la base a una cuenta sin acceso (solo las
// clases abiertas y dos ajustes). Una clase de regalo empieza en 10 minutos
// (se ve el botón de entrar) y la masterclass la semana que viene.
const enMin = (min: number) => new Date(Date.now() + min * 60000).toISOString();
const CLUB_MOCK_GRATIS = {
  ...CLUB_MOCK,
  sessions: [
    ...CLUB_MOCK.sessions.filter((s) => s.open_to_guests),
    { id: "g-regalo", starts_at: enMin(10), kind: "clase" as const, subject: "oratoria" as const, title: "Hablar con seguridad frente a cualquiera", teacher: "Holman", teacher_id: null, description: "Respiración, pausa y mirada para que tu mensaje llegue.", zoom_url: null, recording_id: null, open_to_guests: true, published: true },
    { id: "g-regalo-2", starts_at: enMin(7 * 24 * 60 + 2 * 60), kind: "clase" as const, subject: "ventas" as const, title: "Clase de ventas", teacher: "Zack", teacher_id: null, description: null, zoom_url: null, recording_id: null, open_to_guests: true, published: true },
    { id: "g-master", starts_at: enMin(4 * 24 * 60), kind: "masterclass" as const, subject: "abierta" as const, title: "Cómo generar ingresos con negocios digitales", teacher: "Holman", teacher_id: null, description: null, zoom_url: null, recording_id: null, open_to_guests: true, published: true },
  ],
  settings: { horario: CLUB_MOCK.settings.horario, grupo_gratis_url: "https://chat.whatsapp.com/ejemplo-gratis" },
};

export default function EcosPreview() {
  return (
    <>
      <div className="dev-preview-bar" role="status">
        Vista previa con datos de ejemplo ·{" "}
        <Link to="/ecos/preview">Panel del miembro</Link> ·{" "}
        <Link to="/ecos/preview/admin">Admin · ECOS</Link> ·{" "}
        <Link to="/ecos/preview/activar">Sin activar</Link> ·{" "}
        <Link to="/ecos/preview/prueba">Mes gratis</Link> ·{" "}
        <Link to="/ecos/preview/prueba-14">Prueba 14 días</Link> ·{" "}
        <Link to="/ecos/preview/bloqueado">Plan gratis</Link> ·{" "}
        <Link to="/ecos/preview/afiliado/negocio">Afiliado</Link> ·{" "}
        <Link to="/ecos/preview/vida">ECOS Life</Link> ·{" "}
        <Link to="/ecos/preview/proceso">Mi progreso</Link> ·{" "}
        <Link to="/ecos/preview/sin-proceso/proceso">Mi progreso (candado)</Link> ·{" "}
        <Link to="/ecos/preview/clientes">Admin · Clientes</Link> ·{" "}
        <Link to="/ecos/preview/marca/proceso">Mi progreso (Marca)</Link> ·{" "}
        <Link to="/ecos/preview/sol/equipo">Sol · Mis clientes</Link> ·{" "}
        <Link to="/ecos/preview/correos">Admin · Correos</Link> ·{" "}
        <Link to="/ecos/preview/torre">Admin · Portada</Link> ·{" "}
        <Link to="/ecos/preview/finanzas">Admin · Finanzas</Link> ·{" "}
        <Link to="/ecos/preview/agenda">Admin · Agenda</Link> ·{" "}
        <Link to="/ecos/preview/sesiones">Sesiones</Link> ·{" "}
        <Link to="/ecos/preview/tareas">Pendientes</Link> ·{" "}
        <Link to="/ecos/preview/sol/tareas">Pendientes (Sol)</Link> ·{" "}
        <Link to="/ecos/preview/zack/agenda">Mi agenda (Zack)</Link>
      </div>
      <Routes>
        <Route
          path="activar"
          element={
            <ClubContext.Provider value={CLUB_CTX}>
              <MembresiaInactiva member={null} />
            </ClubContext.Provider>
          }
        />
        <Route
          path="basico/*"
          element={
            <ClubMockContext.Provider value={CLUB_MOCK_GRATIS}>
              <ClubContext.Provider value={CLUB_BASICO}>
                <ClubLayout base="/ecos/preview/basico" />
              </ClubContext.Provider>
            </ClubMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
          <Route path="yo" element={<Yo />} />
          <Route path="podcast" element={<PodcastClub />} />
          <Route path="vida/*" element={<LifeApp user={{ id: "preview", email: "ana@ejemplo.com" }} base="/ecos/preview/basico/vida" hoy="/ecos/preview/basico" modo="local" />} />
          <Route path="*" element={null} />
        </Route>
        <Route
          path="afiliado/*"
          element={
            <ClubMockContext.Provider value={CLUB_MOCK_GRATIS}>
              <ClubContext.Provider value={CLUB_AFILIADO}>
                <ClubLayout base="/ecos/preview/afiliado" />
              </ClubContext.Provider>
            </ClubMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
          <Route path="yo" element={<Yo />} />
          <Route path="podcast" element={<PodcastClub />} />
          <Route path="negocio" element={<Referidos />} />
          <Route path="negocio/recomendar" element={<Recomendar />} />
          <Route path="negocio/material" element={<MaterialPromo />} />
          <Route path="negocio/material/catalogo" element={<Catalogo />} />
          <Route path="*" element={null} />
        </Route>
        <Route
          path="bloqueado/*"
          element={
            <ClubMockContext.Provider value={CLUB_MOCK_GRATIS}>
              <ClubContext.Provider value={CLUB_BLOQUEADO}>
                <ClubLayout base="/ecos/preview/bloqueado" />
              </ClubContext.Provider>
            </ClubMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
          <Route path="yo" element={<Yo />} />
          <Route path="podcast" element={<PodcastClub />} />
          <Route path="vida/*" element={<LifeApp user={{ id: "preview", email: "ana@ejemplo.com" }} base="/ecos/preview/bloqueado/vida" hoy="/ecos/preview/bloqueado" modo="local" />} />
          <Route path="*" element={null} />
        </Route>
        <Route
          path="prueba"
          element={
            <ClubMockContext.Provider value={CLUB_MOCK}>
              <ClubContext.Provider value={CLUB_PRUEBA}>
                <ClubLayout base="/ecos/preview" />
              </ClubContext.Provider>
            </ClubMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
        </Route>
        <Route
          path="prueba-14"
          element={
            <ClubMockContext.Provider value={CLUB_MOCK}>
              <ClubContext.Provider value={CLUB_PRUEBA_14}>
                <ClubLayout base="/ecos/preview" />
              </ClubContext.Provider>
            </ClubMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
        </Route>
        <Route
          path="sesiones"
          element={
            <ProcesoMockContext.Provider value={PROCESO_ADMIN_MOCK}>
              <ApuntesMockContext.Provider value={APUNTES_MOCK}>
                <div className="adm-shell">
                  <AdminSidebar />
                  <div className="adm-main">
                    <AdminTopbar />
                    <div className="adm-content"><SesionesView /></div>
                  </div>
                </div>
              </ApuntesMockContext.Provider>
            </ProcesoMockContext.Provider>
          }
        />
        <Route
          path="clientes"
          element={
            <ProcesoMockContext.Provider value={PROCESO_ADMIN_MOCK}>
              <RedesMockContext.Provider value={REDES_MOCK}>
              <EntregablesMockContext.Provider value={ENTREGABLES_MOCK}>
                <div className="adm-shell">
                  <AdminSidebar />
                  <div className="adm-main">
                    <AdminTopbar />
                    <div className="adm-content">
                      <ContactosMockContext.Provider value={CONTACTOS_MOCK}>
                        <ClientesView />
                      </ContactosMockContext.Provider>
                    </div>
                  </div>
                </div>
              </EntregablesMockContext.Provider>
              </RedesMockContext.Provider>
            </ProcesoMockContext.Provider>
          }
        />
        <Route
          path="marca"
          element={
            <ProcesoMockContext.Provider value={PROCESO_MARCA_MOCK}>
              {/* La clienta no es del equipo: sin «Mis clientes» en su menú. */}
              <RedesMockContext.Provider value={{ ...REDES_MOCK, misClientes: [] }}>
              <EntregablesMockContext.Provider value={ENTREGABLES_MOCK}>
                <ClubMockContext.Provider value={CLUB_MOCK}>
                  <ClubContext.Provider value={CLUB_CTX}>
                    <ClubLayout base="/ecos/preview/marca" />
                  </ClubContext.Provider>
                </ClubMockContext.Provider>
              </EntregablesMockContext.Provider>
              </RedesMockContext.Provider>
            </ProcesoMockContext.Provider>
          }
        >
          <Route path="proceso" element={<Proceso />} />
          <Route path="*" element={<Inicio />} />
        </Route>
        <Route
          path="sol"
          element={
            <AnfitrionMockContext.Provider value={SOL_MOCK}>
            <TareasMockContext.Provider value={TAREAS_SOL}>
            <RedesMockContext.Provider value={REDES_MOCK}>
              <ProcesoMockContext.Provider value={PROCESO_VACIO}>
                <ClubMockContext.Provider value={CLUB_MOCK}>
                  <ClubContext.Provider value={CLUB_CTX}>
                    <ClubLayout base="/ecos/preview/sol" />
                  </ClubContext.Provider>
                </ClubMockContext.Provider>
              </ProcesoMockContext.Provider>
            </RedesMockContext.Provider>
            </TareasMockContext.Provider>
            </AnfitrionMockContext.Provider>
          }
        >
          <Route path="equipo" element={<MisClientes />} />
          <Route path="tareas" element={<TareasClub />} />
          <Route path="yo" element={<Yo />} />
          <Route path="podcast" element={<PodcastClub />} />
          <Route path="agenda" element={<MiAgenda />} />
          <Route path="*" element={<Inicio />} />
        </Route>
        <Route
          path="torre"
          element={
            <AdminEcosMockContext.Provider value={ADMIN_MOCK}>
              <ProcesoMockContext.Provider value={PROCESO_MOCK}>
                <CorreosMockContext.Provider value={correosMock}>
                  <div className="adm-shell">
                    <AdminSidebar />
                    <div className="adm-main">
                      <AdminTopbar />
                      <div className="adm-content">
                        <DashboardView />
                      </div>
                    </div>
                  </div>
                </CorreosMockContext.Provider>
              </ProcesoMockContext.Provider>
            </AdminEcosMockContext.Provider>
          }
        />
        <Route
          path="zack"
          element={
            <AnfitrionMockContext.Provider value={ZACK_MOCK}>
              <ProcesoMockContext.Provider value={PROCESO_MOCK}>
                <ClubMockContext.Provider value={CLUB_MOCK}>
                  <ClubContext.Provider value={CLUB_CTX}>
                    <ClubLayout base="/ecos/preview/zack" />
                  </ClubContext.Provider>
                </ClubMockContext.Provider>
              </ProcesoMockContext.Provider>
            </AnfitrionMockContext.Provider>
          }
        >
          <Route path="agenda" element={<MiAgenda />} />
          <Route path="*" element={<Inicio />} />
        </Route>
        <Route
          path="agenda"
          element={
            <AgendaMockContext.Provider value={AGENDA_MOCK}>
              <div className="adm-shell">
                <AdminSidebar />
                <div className="adm-main">
                  <AdminTopbar />
                  <div className="adm-content">
                    <AgendaView />
                  </div>
                </div>
              </div>
            </AgendaMockContext.Provider>
          }
        />
        <Route
          path="tareas"
          element={
            <TareasMockContext.Provider value={TAREAS_MOCK}>
              <div className="adm-shell">
                <AdminSidebar />
                <div className="adm-main">
                  <AdminTopbar />
                  <div className="adm-content">
                    <div className="adm-page">
                      <header className="adm-page-head">
                        <h1>Pendientes del equipo</h1>
                        <p>Lo que falta entregarle a cada cliente, quién lo lleva y en qué va.</p>
                      </header>
                      <TareasTablero nombre="Holman" admin />
                    </div>
                  </div>
                </div>
              </div>
            </TareasMockContext.Provider>
          }
        />
        <Route
          path="finanzas"
          element={
            <FinanzasMockContext.Provider value={FINANZAS_MOCK}>
              <div className="adm-shell">
                <AdminSidebar />
                <div className="adm-main">
                  <AdminTopbar />
                  <div className="adm-content">
                    <FinanzasView />
                  </div>
                </div>
              </div>
            </FinanzasMockContext.Provider>
          }
        />
        <Route
          path="correos"
          element={
            <CorreosMockContext.Provider value={correosMock}>
              <div className="adm-shell">
                <AdminSidebar />
                <div className="adm-main">
                  <AdminTopbar />
                  <div className="adm-content">
                    <CorreosView />
                  </div>
                </div>
              </div>
            </CorreosMockContext.Provider>
          }
        />
        <Route
          path="sin-proceso"
          element={
            <ProcesoMockContext.Provider value={PROCESO_VACIO}>
              <ClubMockContext.Provider value={CLUB_MOCK}>
                <ClubContext.Provider value={CLUB_CTX}>
                  <ClubLayout base="/ecos/preview/sin-proceso" />
                </ClubContext.Provider>
              </ClubMockContext.Provider>
            </ProcesoMockContext.Provider>
          }
        >
          <Route index element={<Inicio />} />
          <Route path="proceso" element={<Proceso />} />
        </Route>
        <Route
          path="admin"
          element={
            <AdminEcosMockContext.Provider value={ADMIN_MOCK}>
              <div className="adm-shell">
                <AdminSidebar />
                <div className="adm-main">
                  <AdminTopbar />
                  <div className="adm-content">
                    <EcosAdminView />
                  </div>
                </div>
              </div>
            </AdminEcosMockContext.Provider>
          }
        />
        <Route
          element={
            <ProcesoMockContext.Provider value={PROCESO_MOCK}>
              <ClubMockContext.Provider value={CLUB_MOCK}>
                <ClubContext.Provider value={CLUB_CTX}>
                  <ClubLayout base="/ecos/preview" />
                </ClubContext.Provider>
              </ClubMockContext.Provider>
            </ProcesoMockContext.Provider>
          }
        >
          <Route path="proceso" element={<Proceso />} />
          <Route path="vida/*" element={<LifeApp user={{ id: "preview", email: "ana@ejemplo.com" }} base="/ecos/preview/vida" hoy="/ecos/preview" modo="local" />} />
          <Route index element={<Inicio />} />
          <Route path="clases" element={<Clases />} />
          <Route path="mis-clases" element={<MisClases />} />
          <Route path="grabaciones" element={<Grabaciones />} />
          <Route path="material" element={<Material />} />
          <Route path="cursos" element={<Cursos />} />
          <Route path="comunidad" element={<Comunidad />} />
          <Route path="negocio" element={<Referidos />} />
          <Route path="negocio/empieza" element={<Navigate to="../recomendar" relative="path" replace />} />
          <Route path="negocio/recomendar" element={<Recomendar />} />
          <Route path="negocio/contactos" element={<ContactosEmbajadorMockContext.Provider value={CONTACTOS_EMBAJADOR_MOCK}><MisContactos /></ContactosEmbajadorMockContext.Provider>} />
          <Route path="negocio/material" element={<MaterialPromo />} />
          <Route path="negocio/material/catalogo" element={<Catalogo />} />
          <Route path="yo" element={<Yo />} />
          <Route path="podcast" element={<PodcastClub />} />
          <Route path="cuenta" element={<Cuenta />} />
        </Route>
      </Routes>
    </>
  );
}
