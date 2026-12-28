import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { guardarReferido } from "@/lib/referido";
import { guardarCampana } from "@/lib/campana";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import SiteLayout from "@/components/SiteLayout";
import { ADMIN, AGENDAR, CLUB, MASTERCLASS, ACADEMY, OFERTA, REUNION, SESION, SESION_RESERVADA } from "@/lib/routes";
import { activarApp, appDe, desactivarApp } from "@/lib/app-instalable";

// Páginas públicas (cargadas al inicio)
import Home from "@/pages/Home";
import Historia from "@/pages/Historia";
import Experiencias from "@/pages/Experiencias";
import Tienda from "@/pages/Tienda";
import Blog from "@/pages/Blog";
import BlogArticulo from "@/pages/BlogArticulo";
import NoEncontrada from "@/pages/NoEncontrada";
import Podcast from "@/pages/Podcast";
import Privacidad from "@/pages/policies/Privacidad";
import Cookies from "@/pages/policies/Cookies";
import Descargos from "@/pages/policies/Descargos";
import Terminos from "@/pages/policies/Terminos";
import Trabaja from "@/pages/policies/Trabaja";
import Copyright from "@/pages/policies/Copyright";
import Reembolsos from "@/pages/policies/Reembolsos";
import TerminosEcos from "@/pages/policies/TerminosEcos";
import Ecos from "@/pages/Ecos";

// ECOS Business Club — zona de miembros (lazy: no pesa en el sitio público)
const EcosEntrar = lazy(() => import("@/pages/EcosEntrar"));
const EcosClave = lazy(() => import("@/pages/EcosClave"));
const EcosAyuda = lazy(() => import("@/pages/EcosAyuda"));
const ClubRoute = lazy(() => import("@/components/ClubRoute"));
const ClubLayout = lazy(() => import("@/club/ClubLayout"));
const ClubActivar = lazy(() => import("@/club/MembresiaInactiva"));
const ClubInicio = lazy(() => import("@/club/pages/Inicio"));
const ClubClases = lazy(() => import("@/club/pages/Clases"));
const ClubMisClases = lazy(() => import("@/club/pages/MisClases"));
const ClubGrabaciones = lazy(() => import("@/club/pages/Grabaciones"));
const ClubMaterial = lazy(() => import("@/club/pages/Material"));
const ClubPodcast = lazy(() => import("@/club/pages/PodcastClub"));
const ClubCursos = lazy(() => import("@/club/pages/Cursos"));
const ClubComunidad = lazy(() => import("@/club/pages/Comunidad"));
const Masterclass = lazy(() => import("@/pages/Masterclass"));
const Academy = lazy(() => import("@/pages/Academy"));
const Marisol = lazy(() => import("@/pages/Marisol"));
const ClubReferidos = lazy(() => import("@/club/pages/Referidos"));
const ClubRecomendar = lazy(() => import("@/club/pages/Recomendar"));
const ClubMisContactos = lazy(() => import("@/club/pages/MisContactos"));
const ClubCatalogo = lazy(() => import("@/club/pages/Catalogo"));
const ClubMaterialPromo = lazy(() => import("@/club/pages/MaterialPromo"));
const Agendar = lazy(() => import("@/pages/Agendar"));
const Sesion = lazy(() => import("@/pages/Sesion"));
const Reunion = lazy(() => import("@/pages/Reunion"));
const Oferta = lazy(() => import("@/pages/Oferta"));
const AgendaCancelar = lazy(() => import("@/pages/AgendaCancelar"));
const AgendaCambiar = lazy(() => import("@/pages/AgendaCambiar"));
const SesionReservada = lazy(() => import("@/pages/SesionReservada"));
const Links = lazy(() => import("@/pages/Links"));
const Tarjeta = lazy(() => import("@/pages/Tarjeta"));
const Claridad = lazy(() => import("@/pages/Claridad"));
const Emociones = lazy(() => import("@/pages/Emociones"));
const Cursos = lazy(() => import("@/pages/Cursos"));
const ClubCuenta = lazy(() => import("@/club/pages/Cuenta"));
const ClubProceso = lazy(() => import("@/club/pages/Proceso"));
const ClubMiAgenda = lazy(() => import("@/club/pages/MiAgenda"));
const ClubMisClientes = lazy(() => import("@/club/pages/MisClientes"));
const ClubTareas = lazy(() => import("@/club/pages/Tareas"));
const ClubVida = lazy(() => import("@/club/pages/Vida"));
const ClubYo = lazy(() => import("@/club/pages/Yo"));

// Solo en desarrollo: el panel y el admin de ECOS con datos de ejemplo.
// En producción `import.meta.env.DEV` es false y el chunk no se genera.
const EcosPreview = import.meta.env.DEV ? lazy(() => import("@/dev/EcosPreview")) : null;

// Páginas admin (lazy-loaded — el bundle del admin no se carga si no entras)
const AdminLogin = lazy(() => import("@/pages/AdminLogin"));
const AdminLayout = lazy(() => import("@/admin/AdminLayout"));
const Dashboard = lazy(() => import("@/admin/pages/Dashboard"));
const Transacciones = lazy(() => import("@/admin/pages/Transacciones"));
const Productos = lazy(() => import("@/admin/pages/Productos"));
const Vendedores = lazy(() => import("@/admin/pages/Vendedores"));
const Solicitudes = lazy(() => import("@/admin/pages/Solicitudes"));
const Auditoria = lazy(() => import("@/admin/pages/Auditoria"));
const Resenas = lazy(() => import("@/admin/pages/Resenas"));
const Instagram = lazy(() => import("@/admin/pages/Instagram"));
const Configuracion = lazy(() => import("@/admin/pages/Configuracion"));
const AdminEcos = lazy(() => import("@/admin/pages/Ecos"));
const AdminClientes = lazy(() => import("@/admin/pages/Clientes"));
const AdminSesiones = lazy(() => import("@/admin/pages/Sesiones"));
const AdminTareas = lazy(() => import("@/admin/pages/Tareas"));
const AdminCorreos = lazy(() => import("@/admin/pages/Correos"));
const AdminAgenda = lazy(() => import("@/admin/pages/Agenda"));
const AdminFinanzas = lazy(() => import("@/admin/pages/Finanzas"));
const Tests = lazy(() => import("@/admin/pages/Tests"));
const TestAutodescubrimiento = lazy(() => import("@/admin/test/TestAutodescubrimiento"));
const TestDinero = lazy(() => import("@/admin/test/TestDinero"));
const ProtectedRoute = lazy(() => import("@/components/ProtectedRoute"));

function LoadingFallback() {
  return (
    <div
      style={{
        display: "grid",
        placeItems: "center",
        minHeight: "100vh",
        color: "var(--gold)",
        fontSize: 14,
        letterSpacing: "0.1em",
      }}
    >
      Cargando…
    </div>
  );
}

/**
 * El código de un embajador (`?ref=CODIGO`) se captura en cualquier página y en
 * cada navegación, porque alguien puede llegar a la tienda, al club o al blog.
 *
 * Los enlaces viejos apuntaban a la home (`/?ref=`): esos llevan ahora a la
 * página del club, que es a donde casi siempre se invita.
 */
function CapturaReferido() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    // La visita de campaña (pauta) se recuerda aparte: de ella sale la parte de Roger.
    guardarCampana(search, pathname);
    const ref = new URLSearchParams(search).get("ref");
    if (!ref) return;
    guardarReferido(ref);
    if (pathname === "/") navigate(`${CLUB.landing}?ref=${encodeURIComponent(ref)}`, { replace: true });
  }, [pathname, search, navigate]);
  return null;
}

/** Dentro de la Torre o del panel de ECOS, el acceso directo del celular abre ese panel (ver lib/app-instalable). */
function AppInstalable() {
  const app = appDe(useLocation().pathname);
  useEffect(() => {
    if (!app) return;
    activarApp(app);
    return desactivarApp;
  }, [app]);
  return null;
}

export default function App() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <CapturaReferido />
      <AppInstalable />
      <AnalyticsTracker />
      <Routes>
        {/* Sitio público */}
        <Route element={<SiteLayout />}>
          {/* ECOS Academy, en «Próximamente» (enlazada en el menú, noindex). */}
          <Route path={ACADEMY} element={<Academy />} />
          <Route path="/" element={<Home />} />
          <Route path="/historia" element={<Historia />} />
          <Route path="/experiencias" element={<Experiencias />} />
          <Route path="/tienda" element={<Tienda />} />
          <Route path="/podcast" element={<Podcast />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogArticulo />} />
          <Route path="/privacidad" element={<Privacidad />} />
          <Route path="/cookies" element={<Cookies />} />
          <Route path="/descargos" element={<Descargos />} />
          <Route path="/terminos" element={<Terminos />} />
          <Route path="/trabaja" element={<Trabaja />} />
          <Route path="/copyright" element={<Copyright />} />
          <Route path="/reembolsos" element={<Reembolsos />} />
          <Route path="/ecos/terminos" element={<TerminosEcos />} />
          <Route path={CLUB.ayuda} element={<EcosAyuda />} />
          <Route path={CLUB.landing} element={<Ecos />} />
          {/* Cualquier enlace que no exista: con menú y pie, y un camino de vuelta. */}
          <Route path="*" element={<NoEncontrada />} />
        </Route>

        {/*
          ECOS — mundo aparte del admin: otra puerta, otro aspecto, otra guarda.
          ClubRoute exige membresía ACTIVA (la escribe el webhook de Stripe).
        */}
        {/* Agenda propia: Sesión de Claridad (con ?ref= de embajador) y sesiones de coaching. */}
        <Route path={AGENDAR} element={<Agendar />} />
        <Route path={`${AGENDAR}/cancelar`} element={<AgendaCancelar />} />
        <Route path={`${AGENDAR}/cambiar`} element={<AgendaCambiar />} />
        <Route path={SESION} element={<Sesion />} />
        <Route path={REUNION} element={<Reunion />} />
        <Route path={OFERTA} element={<Oferta />} />
        <Route path={SESION_RESERVADA} element={<SesionReservada />} />
        {/* El enlace de la bio de Instagram: página sola, sin menú ni pie. */}
        <Route path="/links" element={<Links />} />
        <Route path="/tarjeta" element={<Navigate to="/tarjeta/holman" replace />} />
        <Route path="/tarjeta/:slug" element={<Tarjeta />} />
        <Route path="/claridad" element={<Claridad />} />
        {/* Venta del curso «Gestión de las emociones» (pago en Hotmart). */}
        <Route path="/emociones" element={<Emociones />} />
        {/* La colección de cursos, en claro. Enlazada en el menú de arriba («Cursos»). */}
        <Route path="/cursos" element={<Cursos />} />
        <Route path={CLUB.entrar} element={<EcosEntrar />} />
        <Route path={CLUB.clave} element={<EcosClave />} />
        {/* La masterclass abierta (lead magnet). El enlace de invitado de los miembros abre la misma. */}
        <Route path={MASTERCLASS} element={<Masterclass />} />
        <Route path={CLUB.invitado} element={<Masterclass />} />
        <Route path="/marisol" element={<Marisol />} />
        <Route path="/sol" element={<Navigate to="/marisol" replace />} />
        {EcosPreview && <Route path="/ecos/preview/*" element={<EcosPreview />} />}
        {/* Solo en desarrollo: los tests sin login, para revisarlos en local. */}
        {import.meta.env.DEV && <Route path="/dev/test" element={<TestAutodescubrimiento />} />}
        {import.meta.env.DEV && <Route path="/dev/test-dinero" element={<TestDinero />} />}
        <Route path={CLUB.activar} element={<ClubRoute><ClubActivar /></ClubRoute>} />
        <Route
          path={CLUB.panel}
          element={
            <ClubRoute>
              <ClubLayout />
            </ClubRoute>
          }
        >
          <Route index element={<ClubInicio />} />
          <Route path="clases" element={<ClubClases />} />
          <Route path="mis-clases" element={<ClubMisClases />} />
          <Route path="grabaciones" element={<ClubGrabaciones />} />
          <Route path="material" element={<ClubMaterial />} />
          <Route path="podcast" element={<ClubPodcast />} />
          <Route path="cursos" element={<ClubCursos />} />
          <Route path="comunidad" element={<ClubComunidad />} />
          <Route path="negocio" element={<ClubReferidos />} />
          <Route path="negocio/empieza" element={<Navigate to="../recomendar" relative="path" replace />} />
          <Route path="negocio/recomendar" element={<ClubRecomendar />} />
          <Route path="negocio/contactos" element={<ClubMisContactos />} />
          <Route path="negocio/material" element={<ClubMaterialPromo />} />
          <Route path="negocio/material/catalogo" element={<ClubCatalogo />} />
          {/* El catálogo ahora vive dentro de Material. */}
          <Route path="negocio/catalogo" element={<Navigate to="../material/catalogo" relative="path" replace />} />
          {/* Comisiones ahora es la portada de Negocio. */}
          <Route path="negocio/comisiones" element={<Navigate to=".." relative="path" replace />} />
          {/* Dirección vieja de Comisiones: ahora vive dentro de Negocio. */}
          <Route path="referidos" element={<Navigate to="../negocio" relative="path" replace />} />
          <Route path="yo" element={<ClubYo />} />
          <Route path="cuenta" element={<ClubCuenta />} />
          <Route path="proceso" element={<ClubProceso />} />
          <Route path="agenda" element={<ClubMiAgenda />} />
          <Route path="equipo" element={<ClubMisClientes />} />
          <Route path="tareas" element={<ClubTareas />} />
          <Route path="vida/*" element={<ClubVida />} />
        </Route>

        {/*
          Las reseñas ya no se envían desde el sitio público (brief "Badges y
          descripciones", ago 2026): las sube Holman una por una desde
          /admin/resenas, que va detrás del login.
        */}

        {/*
          Administración — solo Roger y Holman. Vive en una ruta propia (ver
          src/lib/routes.ts) sin enlace en el sitio; /login y /admin ya no existen.
        */}
        <Route path={ADMIN.login} element={<AdminLogin />} />
        {/* Tests de coach: fuera del layout para compartir pantalla limpia. */}
        <Route
          path={ADMIN.testAutodescubrimiento}
          element={
            <ProtectedRoute>
              <TestAutodescubrimiento />
            </ProtectedRoute>
          }
        />
        <Route
          path={ADMIN.testDinero}
          element={
            <ProtectedRoute>
              <TestDinero />
            </ProtectedRoute>
          }
        />
        <Route
          path={ADMIN.base}
          element={
            <ProtectedRoute>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="transacciones" element={<Transacciones />} />
          <Route path="productos" element={<Productos />} />
          <Route path="vendedores" element={<Vendedores />} />
          {/* Reportes se juntó con Finanzas (nov 2026): las ventas y gastos se anotan allá. */}
          <Route path="reportes" element={<Navigate to={ADMIN.transacciones} replace />} />
          <Route path="solicitudes" element={<Solicitudes />} />
          <Route path="resenas" element={<Resenas />} />
          <Route path="instagram" element={<Instagram />} />
          <Route path="auditoria" element={<Auditoria />} />
          <Route path="configuracion" element={<Configuracion />} />
          <Route path="ecos" element={<AdminEcos />} />
          <Route path="clientes" element={<AdminClientes />} />
          <Route path="sesiones" element={<AdminSesiones />} />
          <Route path="tareas" element={<AdminTareas />} />
          <Route path="correos" element={<AdminCorreos />} />
          <Route path="agenda" element={<AdminAgenda />} />
          <Route path="finanzas" element={<AdminFinanzas />} />
          {/* Elige cuál de los dos tests abrir. */}
          <Route path="test" element={<Tests />} />
        </Route>

      </Routes>
    </Suspense>
  );
}
