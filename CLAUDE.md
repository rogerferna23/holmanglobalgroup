# CLAUDE.md

Este archivo proporciona orientación a Claude Code (claude.ai/code) al trabajar con el código de este repositorio.

## Descripción General del Proyecto

**HGG (Holman Global Group)** es una landing page premium para una consultoría de coaching, branding y sistemas digitales. El sitio enfatiza el diseño visual y las interacciones suaves basadas en scroll.

- **Idioma Principal**: Español
- **Stack**: Vite 7 + React 19 + React Router 7, TypeScript 5 (strict), Supabase (Auth + DB + Edge Functions), Stripe
- **Estilos**: CSS puro con tokens de diseño en `:root` (sin frameworks de utilidades)
- **Deploy**: Sitio completamente estático (pre-renderizado a HTML)

## Comandos

```bash
pnpm dev            # Servidor de desarrollo (Vite, puerto 3000)
pnpm build          # Build de producción a dist/ (tsc --noEmit && vite build)
pnpm preview        # Sirve el build de producción localmente
pnpm typecheck      # Valida TypeScript (sin emit)
```

## Arquitectura y Organización del Código

### Estructura de Directorios

```
app/
  layout.tsx        # Layout raíz: fuentes, metadata, SEO, viewport
  page.tsx          # Home (composición de secciones)
  globals.css       # Sistema de diseño: tokens (colores, tipografía, breakpoints)

components/
  nav.tsx           # Barra de navegación con efecto blur al scroll
  hero.tsx          # Sección hero con parallax y contadores animados
  personas.tsx      # 3 arquetipos de clientes (etapas de engagement)
  process.tsx       # Sección proceso con línea dorada animada
  corazon.tsx       # Sección "Corazón de Elefante" (pilar de marca)
  services.tsx      # Grid de servicios con efecto spotlight
  products.tsx      # Sección de productos/ofertas
  testimonials.tsx  # Testimonial destacado + 4 testimoniales adicionales
  cta-final.tsx     # CTA final centrado
  footer.tsx        # Footer con enlaces de redes sociales
  fab.tsx           # Botón flotante de WhatsApp
  grain.tsx         # Overlay de grano de película (efecto visual)
  reveal.tsx        # Componente wrapper para animaciones de reveal-on-scroll
  icons.tsx         # Librería de iconos SVG (todos inline, sin iconos externos)

lib/
  config.ts         # Metadata centralizada (objeto SITE): nombre, tagline, email, teléfono, redes sociales, URLs
  use-in-view.ts    # Hook React personalizado que envuelve IntersectionObserver para triggers de scroll
```

### Patrones Arquitectónicos Clave

**Tokens de Diseño**: Todos los colores, tipografía, espaciado y breakpoints están definidos como custom properties de CSS (variables) en la parte superior de `app/globals.css` bajo `:root`. Actualiza los tokens ahí, no en estilos inline.

**Animaciones de Scroll**: Hook `use-in-view` personalizado (sin librerías de animación externas) que observa la visibilidad de elementos y dispara animaciones. La mayoría de componentes usan el wrapper `<Reveal>` para comportamiento consistente de reveal-on-scroll.

**Fuentes**: Questrial (display) y Manrope (body) se cargan vía Next.js `next/font` e inyectan como variables CSS (`--font-questrial`, `--font-manrope`) en el layout raíz.

**Metadata**: Toda la metadata del sitio (título, descripción, redes, info de contacto) vive en `lib/config.ts`. Actualiza ahí para consistencia en tags SEO y textos de componentes.

**Sin Frameworks**: Los estilos son CSS vanilla. Sin Tailwind, sin CSS-in-JS. Todos los breakpoints responsivos y efectos están escritos directamente en `app/globals.css`.

## Sistema de Diseño

El diseño proviene de un handoff de claude.ai/design (ver `.design_package/hgg/chats/` para contexto). Características visuales clave:

- **Paleta de Colores**: Tema oscuro con colores acentos definidos como variables CSS
- **Tipografía**: Questrial para encabezados (display), Manrope para cuerpo (pesos múltiples: 200, 300, 400, 500, 600)
- **Animaciones**: Parallax al scroll, animaciones de contadores, reveals escalonados vía IntersectionObserver
- **Efectos**: Overlay de grano de película, efectos blur, estados spotlight al hover

Los tokens CSS y la estructura deben permanecer estables; los componentes se construyen sobre ellos, no los reemplazan.

## Notas de Desarrollo

**Agregar Nuevas Secciones**: 
1. Crea un nuevo componente en `components/`
2. Importalo y agrega a `app/page.tsx`
3. Envuelve animaciones en `<Reveal>` para consistencia
4. Usa tokens de diseño de `app/globals.css` (custom properties CSS)

**Actualizar Info del Sitio**: Edita `lib/config.ts` (nombre, email, teléfono, redes sociales, descripción). Esto alimenta metadata y footer.

**Personalizar Servicios/Testimonios/Personas**: Edita los archivos de componentes respectivos directamente. Los datos están hardcodeados; sin base de datos.

**Modificaciones de CSS**: Todos los estilos viven en `app/globals.css`. Agrega nuevas utilidades o estilos a nivel de componente ahí. Prefiere CSS custom properties para colores o espaciado nuevos.

**Seguridad de Tipos**: `tsconfig.json` enforza `strict: true`. Todos los componentes deben estar correctamente tipados. Usa `React.ReactNode` o interfaces de props específicas.

## Portada (dic 2026)

Retrato de Holman en círculo; el elefante aparece al pasar el cursor (al tocarlo en el celular). Holman no quiere su foto a toda pantalla: le parece pretencioso. Notas musicales solo en «Corazón de Elefante». «Nuestro camino» y «Soluciones» llevan imagen (`public/portada/`, `public/tienda/`). Experiencias: carrusel de historias con foto en `HISTORIAS` (`src/components/testimonials.tsx`), con textos literales de las reseñas; solo clientes, no socios (Alberto, Valeria). Para sumar a alguien: foto vertical en `public/portada/` y una entrada ahí.

## Menú (25 dic 2026)

`src/components/nav.tsx`, lista `MENU`: Nosotros (Historia, Experiencias), Tienda (Para ti, Para tu empresa, Cursos), ECOS (Club, Podcast, Academy «Próximamente») y Blog. A la derecha, un solo botón «ECOS Club» en contorno que al pasar el cursor cambia a «Ingresar» (`/ecos/entrar`) o «Mi panel» con la sesión abierta (en el celular, sin cursor, lleva a `/ecos` o al panel) y el dorado «Sesión de Claridad» (WhatsApp, igual que la portada). Hasta 1024 px se ve el menú del celular; hasta 600 px el nombre del logo va en dos líneas para que quepa el botón. Una página nueva va dentro de un grupo, no suelta en la barra. En páginas de fondo claro (`/cursos`) el mismo menú va dentro de `.nav-claro` (`main.css`). **En fondo claro no se usa el amarillo de la marca**: todo va en el dorado metálico (`#B8913A` y el degradado de `.em-btn`).

## Academy (25 dic 2026)

`/academy` está en «Próximamente»: enlazada en el menú (ECOS), todavía con noindex. Quien deja sus datos queda en `hgg_academy_lista`; un trigger llama a la función `academy-aviso`, que le manda un correo a Holman (`hgg_agenda_ajustes.correo_avisos`), una vez por persona y hasta 30 por hora (migración `20261225_hgg_academy_aviso.sql`). La lista se ve en Torre → ECOS → Academy (`/torre/ecos?ver=academy`, `src/components/admin/ecos/academy.tsx`).

## ECOS Business Club (zona de miembros) y panel de administración

Desde sep 2026 el sitio tiene dos zonas privadas **separadas a propósito** (documento maestro: https://claude.ai/code/artifact/bafa0f68-ee42-4b42-ba9d-5d6a28259ae1):

| | Administración | ECOS |
|---|---|---|
| Rutas | `src/lib/routes.ts` → `ADMIN.*` (base provisional `/torre`, sin enlace en el sitio, noindex) | `CLUB.*` → `/ecos` (venta), `/ecos/entrar`, `/ecos/panel/*` |
| Quién | roles `super`/`admin`/`vendor` (`ProtectedRoute` exige rol) | cualquier cuenta con sesión entra (`ClubRoute`); sin acceso (`tieneAcceso`) ve el panel con candados (`PanelBloqueado`) |
| Código | `src/admin/`, `src/components/admin/` (+ `admin/ecos/` para el club) | `src/club/` (layout + páginas), `src/contexts/ClubContext.tsx`, `src/lib/club-store.ts` |
| Datos | tablas existentes | `ecos_members`, `ecos_library`, `ecos_sessions`, `ecos_settings`, `ecos_guests` (migraciones `20260914_ecos_*.sql`) |

- `src/lib/ecos.ts` concentra las decisiones de negocio (precio $47, plazas de $4, cupo fundador, fin de la prueba) y el cálculo del reparto que muestra el admin.
- El **estado del miembro lo escribe solo el webhook de Stripe** (`supabase/functions/ecos-webhook`); el navegador nunca toca `status`.
- **Prueba de 7 días para todos** (migración `20261015_ecos_prueba_14_dias.sql`, desde oct 2026 con 14; desde nov 2026 7 días, `20261115_ecos_prueba_7_dias.sql`; del 27 al 30 nov 2026, 14 por Black Friday, `20261127_ecos_prueba_14_black_friday.sql`, y desde el 1 dic vuelve a 7): quien no entra como fundador (cupo lleno o pasado el 5 de noviembre, `ecos_settings.trial_end`; antes era el 1) recibe `prueba_hasta = registro + 7 días` (`ecos_settings.prueba_dias`). Una sola prueba por cuenta. La regla vive en `ecos_en_prueba()` (SQL) y `enPrueba()`/`finDePrueba()` (`src/lib/ecos.ts`). `ecos-checkout` no cobra hasta el fin de la prueba de cada quien y toma el código del embajador del metadata de la cuenta si el navegador ya no lo tiene. `ecos-recordatorios` avisa a 4 y 2 días del fin de cada persona y el mismo día.
- **Mes gratis sin tarjeta** (migraciones `20260929_ecos_prueba_sin_tarjeta.sql` y `20261003_ecos_inscripcion_al_registrarse.sql`): al crear la cuenta, un trigger sobre `auth.users` llama a `ecos_inscribir()`, que crea la ficha `pendiente` y la marca `founder` si hay cupo (el panel reintenta con `ecos_unirse_prueba()`). `pendiente + founder + antes de trial_end` = acceso (`enPrueba`/`is_ecos_member()`), pero **sin beneficios** (descuento/comisión solo con `activo`, cortesía o profesor). El cupo se ocupa al registrarse. Checkout y portal: `ecos-checkout`, `ecos-portal`. Ver `supabase/functions/README.md` para secrets y despliegue.
- **Reparto: Roger cobra solo campañas.** Lo que queda tras Stripe, embajadores y plazas es de Holman, salvo el % del socio de campañas (Roger, 20%), que se aplica solo a lo que pagan los miembros con `de_campana` (migración `20261014_ecos_origen_campana.sql`). El sitio detecta la visita de pauta en `src/lib/campana.ts` (`utm_medium=paid|cpc|ads…` o `gclid`/`ttclid`/`msclkid`; el `fbclid` solo NO cuenta), viaja en el metadata del registro y un trigger marca la ficha. El admin la corrige en Miembros → Ficha.
- El trigger `handle_new_user` asigna **siempre** rol `member`; los admins se promueven por servidor (`admin-create-user` o SQL). Nunca leer el rol del metadata del navegador.
- `/login` y `/admin` ya no existen. Para cambiar la ruta del admin: una sola constante, `ADMIN_BASE`.
- **Vista previa sin Supabase** (solo `pnpm dev`): `/ecos/preview` (panel del miembro) y `/ecos/preview/admin` (sección ECOS del admin) con datos de ejemplo de `src/dev/`. Se monta solo con `import.meta.env.DEV`; el build de producción no la incluye. Los datos entran por `ClubMockContext` / `AdminEcosMockContext`.
- Rutas públicas nuevas → `scripts/seo-routes.mjs` (sitemap + HTML por ruta). Las privadas del club van en `Disallow`; la del admin **no se lista** en robots.txt a propósito.

- **Plan gratis** (29 nov 2026, idea de Sol; migración `20261129_ecos_plan_gratis.sql`): toda cuenta sin acceso (prueba vencida, pago caído o cancelada) queda en el plan gratis. En su panel, Inicio y Clases muestran `src/club/PlanGratis.tsx`: las **clases abiertas** (`open_to_guests`: la masterclass del mes + una clase de regalo al mes, a mitad de mes: algo en vivo cada ~15 días) y el grupo de WhatsApp (`ecos_settings.grupo_gratis_url`; ahí va el podcast cada semana); lo demás sigue con candado y sin comisión. La clase de regalo cae sola en los días 15 a 21 y rota cada mes (mes mod 4: lun ventas, mar oratoria, jue oratoria, vie marketing; dic 2026 = lun 21, Zack) en `ecos_programar_clases`; se cambia en Torre → ECOS → Clases, casilla «Clase abierta». Entra con `ecos_entrar_abierta()` (15 min antes a 3 h después; Zoom propio de la clase o el general). `ecos-clases` también les avisa de las clases abiertas (no a canceladas ni a bloqueados) y `ecos-entrar` las deja pasar. `/masterclass` busca solo `kind = masterclass`. Vista previa: `/ecos/preview/bloqueado`.
- **Todos entran al Básico** (2 dic 2026, migración `20261202_ecos_todos_entran_basico.sql`): ya no hay prueba sin tarjeta para nadie nuevo. Al crear la cuenta en `/ecos/entrar` se elige **Básico** (gratis, sin tarjeta) o **VIP** (7 días gratis con tarjeta → al terminar el registro va a `/ecos/activar`; `?plan=vip` lo preselecciona). `ecos_inscribir` deja toda ficha nueva con `prueba_guardada = true`, y a una ficha vieja sin prueba se la guarda en vez de abrírsela; quien ya estaba en su prueba sin tarjeta la conserva. Textos de `/ecos`, ayuda, tienda, oferta, términos (versión 2026-12-02) y `ecos-bienvenida` al día. Los enlaces de embajador (`?by=CODIGO`, también en `/masterclass`) dejan la cuenta a su nombre (`referred_by`).
- **Curso abierto al Básico** (8 dic 2026, migración `20261208_ecos_curso_abierto_basico.sql`): un curso con `ecos_library.abierto_hasta` en el futuro lo puede ver también el plan gratis (policy `ecos_library_abierto_read`, aparte de la de miembros); sale en su Inicio (`CursoDeRegalo` en `PlanGratis.tsx`). Hoy: «Música que sana» hasta el 31 dic 2026.
- **Básico desde la masterclass** (2 dic 2026; migración `20261202_ecos_basico_masterclass.sql`): el registro de `/masterclass` (función `ecos-invitado`) guarda el lugar en `ecos_guests` y, si el correo no tiene cuenta, la crea sin contraseña con `user_metadata.plan = 'basico'`. `ecos_inscribir` la deja en el plan gratis («Básico» en el copy) con `prueba_guardada = true`: la prueba VIP de 7 días NO arranca sola (ni al crear la cuenta ni con el reintento de `ClubRoute`) y va **con tarjeta** (Holman, 2 dic): «Empezar mis 7 días VIP» (`PlanGratis.tsx`) lleva a `/ecos/activar` (`MembresiaInactiva`, sin el atajo sin tarjeta) y `ecos-checkout` crea la suscripción con 7 días de prueba y el primer cobro al terminar (migración `20261202_ecos_vip_con_tarjeta.sql` quita `ecos_activar_prueba`). El correo de confirmación trae el botón de acceso de un toque (como `ecos-acceso`). A quien ya es miembro `ecos-clases` no le manda los avisos de invitado (le llegan los de miembro). Cada masterclass tiene su color: `TEMA` en `src/lib/masterclass.ts` (`.tema-<nombre>` en `masterclass.css`) y `ACENTO` en `ecos-invitado`. Vista previa: `/ecos/preview/basico` y `/masterclass?demo`.

## App ECOS: ECOS Life dentro del club (dic 2026)

La app de hábitos ECOS Life (antes proyecto aparte, `~/Documents/Claude/ECOS Life`, Supabase holman-rpg) vive ahora en el panel del club: `CLUB.vida` → `/ecos/panel/vida` (Hoy, Áreas, Metas, Diario, Perfil), abierta para **toda** cuenta, también el Básico. Plan completo por fases: `docs/app-ecos/plan-union.md` (la app unida se llama «ECOS»; se cobra solo en el sitio, nunca dentro de la app).

- Código en `src/life/` (copiado de ECOS Life, mismo stack). Entrada: `src/life/LifeApp.tsx`; en el panel la monta `src/club/pages/Vida.tsx` con la sesión del sitio.
- Datos en tablas `life_*` de la base del club (migración `20261216_life_tablas.sql`, ya corrida): cada fila de su dueño, sin trigger sobre `auth.users` (el perfil lo crea la bienvenida de ECOS Life). Fotos del estudio en el bucket privado `life-estudio`.
- **Estilos encerrados**: todo CSS de `src/life/` va dentro de `@scope (.life-root)` (`:root` → `:scope`; los `@keyframes` afuera). El tema y el acento van en el envoltorio `.life-root` que pinta `ThemeProvider`, nunca en `<html>`. CSS nuevo de ECOS Life: dentro del mismo `@scope`.
- Rutas internas con `ruta('/metas')` (`src/life/lib/ruta.ts`), nunca `'/metas'` a secas. Modo local (datos en el navegador) solo para la vista previa: `/ecos/preview/vida`.
- Recordatorios apagados (`RECORDATORIOS_LISTOS` en `Recordatorios.tsx`) hasta pasar la función `life-recordatorios` al Supabase del club (Fase 3). El service worker de push es `public/ecos-sw.js`.
- Cerrar sesión y borrar la cuenta van en «Mi cuenta» del club, no en el Perfil de ECOS Life.
- **Panel de 5 botones** (15 dic 2026; desde el 18 dic: Life, Aprender, Negocio, **Mi progreso** (`/proceso`) y **Perfil** (antes «Yo», ruta `/yo`)): `BOTONES` en `src/club/ClubLayout.tsx`, barra fija abajo en el celular y lateral en el computador. **Hoy** (`pages/Inicio.tsx`, la portada): la clase (o la de regalo en el Básico, `PlanGratis parte="hero"`), ECOS Life en modo `soloHoy` (sin bienvenida hecha muestra una invitación) y el reto. **Aprender**: pestañas En vivo / Grabaciones / Cursos / Material (`BibliotecaTabs`). **Negocio** igual que antes. **Yo** (`pages/Yo.tsx`, ruta `/ecos/panel/yo`): proceso, metas, diario, áreas, comunidad, cuenta, ajustes de ECOS Life y lo del equipo (profesor, agenda, clientes, Torre). Las direcciones viejas siguen; `botonDe()` decide qué botón se ilumina. ECOS Life ya no tiene menú propio y su «Hoy» (`ruta('/')`) es la portada del panel. Sin acceso se abren Hoy, Yo, ECOS Life, proceso, agenda y equipo (`ABIERTAS_SIN_ACCESO`).
- **El RPG de Holman en Life** (18 dic 2026): en su cuenta, el botón Life abre su RPG (antes app aparte en `~/Documents/Claude/RPG - Corazón de Elefante`, Supabase holman-rpg) en vez de ECOS Life. Va en `public/rpg/` y lo genera `node scripts/rpg-al-panel.mjs` (correrlo tras cada cambio del RPG): usa la sesión del sitio (`hgg-auth`, sin login propio), guarda en `rpg_progreso` (migración `20261218_rpg_holman.sql`, ya corrida; tener fila = ver el RPG) y el estudio en `life_study_entries`. Recordatorios apagados ahí. `src/club/MiRpg.tsx`; `/rpg/*` tiene su propia CSP en `vercel.json`.
- **Podcast dentro del panel** (26 dic 2026, idea de Holman): Aprender → «Podcast» (`/ecos/panel/podcast`, `src/club/pages/PodcastClub.tsx`), abierto para toda cuenta, también el Básico. El audio sale del RSS del canal, así que un episodio nuevo aparece solo; imagen, resumen y video se toman de `EPISODIOS` por la fecha (`src/lib/podcast-audio.ts`). El reproductor (`src/club/AudioPodcast.tsx`) vive en `ClubLayout` y sigue sonando al cambiar de sección.
- **Probadoras de la app vieja** (migración `20261217_life_migracion.sql`): Holman corre `docs/app-ecos/exportar-probadoras.sql` en holman-rpg y pega el JSON con `select life_cargar_migracion($json$ … $json$::jsonb)` en el club. Al abrir ECOS Life con el mismo correo, `life_reclamar()` (lo llama `LifeApp` una vez por sesión) pasa sus datos a su cuenta, solo si aún no tiene perfil. Las fotos del estudio no se pasan. La app vieja (repo `ecos-life`) muestra el aviso «ECOS Life cambió de casa». **Forma fácil** (función `life-probadoras`, Torre → ECOS → pestaña ECOS Life): lee el Supabase viejo directo (secrets `LIFE_VIEJA_URL`, `LIFE_VIEJA_SERVICE_KEY`), guarda sus datos, les crea la cuenta en el Básico (`origen: 'ecos-life'`) y les manda el correo con el acceso de un toque (`avisado_en`, migración `20261218_life_migracion_aviso.sql`).

## Mi progreso (clientes de HGG)

Desde oct 2026, cada cliente con programa ve su avance dentro del club en `CLUB.proceso` → `/ecos/panel/proceso` (se llamaba «Mi proceso»; desde el 18 dic 2026 «Mi progreso» y botón propio en el menú): meta a 90 días, camino por etapas, compromisos (los marca él y les cambia la fecha: `hgg_fecha_compromiso`, migración `20261201_hgg_compromiso_fecha.sql`), sesiones con acta en PDF y Rueda de la Vida inicio vs. ahora. Holman lo maneja en `ADMIN.clientes` → `/torre/clientes`. Código: `src/lib/proceso.ts`, `src/club/pages/Proceso.tsx`, `src/components/admin/clientes-view.tsx`. Datos: `hgg_programas`, `hgg_programa_sesiones`, `hgg_compromisos`, `hgg_mediciones` y bucket privado `procesos` (migración `20261021_hgg_procesos.sql`).

- **El programa da el club** con la cortesía de ECOS marcada `cortesia_programa`: acceso, descuento y comisión sin tocar ninguna otra regla. La pone y la quita `hgg_programa_sincronizar()` (trigger + cron cada hora): vigente si está activo, pausado hace < 14 días o terminado hace < 30. Una cortesía dada a mano nunca se toca.
- El programa se asocia a la cuenta por correo (al crearlo, al registrarse o al abrir «Mi proceso»).
- Miembro sin programa: «Mi proceso» con candado y CTA a la Sesión de Claridad. La ruta se abre aunque el club esté cerrado (historial de quien terminó).
- Vista previa: `/ecos/preview/proceso`, `/ecos/preview/sin-proceso/proceso`, `/ecos/preview/clientes`.
- **Torre → Clientes** (nov 2026) tiene dos pestañas: **Mis clientes** (primero) y **Prospección** (la agenda de WhatsApp, `ContactosView`). Mis clientes: números arriba (activos, sesiones en 30 días, sin sesión hace 3 semanas, + Nuevo cliente), buscador y bloques por línea (Fundadores, Sentido, Marca con Huella, Otros) con etapa, sesiones, compromisos y última sesión (rojo si un activo lleva más de 21 días). Al tocar uno se abre su ficha a todo el ancho con pestañas: **Resumen** (visual, `src/components/admin/cliente-ficha.tsx`: bloques de números, camino por etapas, radar de la Rueda inicio vs. ahora, áreas fuertes y que piden atención, mentalidad y habilidades, compromisos pendientes, sesiones con acta), Sesiones y compromisos, Fórmula M2H2, Rueda de la Vida, Redes y equipo, Ajustes.
- **Cuaderno de sesión** (28 dic 2026): botón «Empezar sesión» en la ficha del cliente. Hoja a pantalla completa para tener al lado de Zoom, dividida como un cuaderno en cuatro bloques de **texto libre**: Objetivo, Contenido (el más grande), Creencias y Cierre. Holman descartó la primera versión (plantillas con preguntas, casillas y marcas por línea) porque lo limitaba: no volver a ponerle preguntas ni pasos. «★ Importante» marca la línea del cursor y sale en «Puntos importantes» del historial. «Repaso» abre a un lado la meta, los compromisos pendientes y la última sesión (cerrado por defecto). Se guarda solo con aviso a la vista y respaldo en `localStorage` si se cae la red. «Terminar sesión» copia el texto que, con la transcripción de Zoom, va a la habilidad `acta-sesion`. **Privado: el cliente nunca lo ve** (tabla aparte `hgg_apuntes_sesion`, solo `is_admin()`, migración `20261228_hgg_apuntes_sesion.sql`). `contenido` guarda los cuatro textos; `leerContenido` convierte al leer las hojas de la primera versión. Código: `src/lib/apuntes.ts` (`BLOQUES`), `src/components/admin/cuaderno-sesion.tsx`, estilos `.cu-` en `src/styles/cuaderno.css`. Vista previa: `/ecos/preview/clientes`.
- **Torre → Sesiones** (28 dic 2026): `ADMIN.sesiones` → `/torre/sesiones` (pestaña del grupo Clientes). El mismo cuaderno, empezando por escribir: «+ Nueva sesión» abre la hoja sin persona y se elige antes, durante o al terminar (un cliente con ficha o «Alguien nuevo», solo con el nombre). Lo que no tiene dueño queda en «Por asignar». Al tocar a una persona se ve su historial: resumen, puntos importantes, compromisos del acta, objetivo, creencias y cierre de cada sesión (junta `hgg_programa_sesiones` y los apuntes de la misma fecha; varios programas con el mismo correo son una sola persona). Quien no tiene ficha guarda el nombre en `hgg_apuntes_sesion.persona` y su resumen en `.resumen`; cuando compra, «Pasa sus sesiones a su ficha». Código: `src/components/admin/sesiones-view.tsx`, `armarPersonas` en `src/lib/apuntes.ts`, estilos `.cs-` en `cuaderno.css`. Migración `20261228_hgg_apuntes_persona.sql`. Vista previa: `/ecos/preview/sesiones`.
- **Entregables con notas por página** (17 dic 2026): lo que se le entrega al cliente (manual de marca, propuesta, maqueta) se sube en Torre → Clientes → ficha → **Entregables** (un PDF por versión; mismo «Qué es» = versiones juntas, p. ej. claro/oscuro). El cliente lo abre en «Mi proceso» → «Tus entregables»: visor a pantalla completa con la página a la izquierda (pdf.js, `pdfjs-dist`, se carga solo al abrir) y sus notas a la derecha (abajo en el celular), y un botón para aprobar la versión. Holman responde y marca resueltas. Código: `src/lib/entregables.ts`, `src/components/entregables-panel.tsx`, estilos `.ent-` en `src/styles/entregables.css`. Datos: `hgg_entregables`, `hgg_entregable_notas` (migración `20261217_hgg_entregables.sql`, ya corrida), PDF en el bucket `procesos`. Vista previa: `/ecos/preview/marca/proceso` y `/ecos/preview/clientes` (PDF de muestra `src/dev/muestra-entregable.pdf`).
- **Equipo y redes** (nov 2026, Sol): Holman asigna por correo quién lleva las redes de cada programa (`hgg_programa_equipo`). Esa persona ve «Mis clientes» en su panel del club (`CLUB.equipo` → `/ecos/panel/equipo`) solo con nombre, programa y etapa (lee por `hgg_equipo_mis_clientes()`, sin policy sobre `hgg_programas`) y anota avances, piezas (en diseño → para aprobar → aprobada → publicada) y números del mes por red. El cliente lo ve en «Mi proceso» → «Tus redes» y aprueba piezas (`hgg_redes_aprobar`). Código: `src/lib/redes-cliente.ts`, `src/components/redes-panel.tsx`, `src/club/pages/MisClientes.tsx`, estilos en `src/styles/redes-panel.css`. Migración `20261123_hgg_redes_equipo.sql`. Vista previa: `/ecos/preview/sol/equipo`, `/ecos/preview/marca/proceso`.

## Pendientes del equipo (dic 2026)

Tablero de tareas para que Holman y Sol se pongan de acuerdo en lo que falta entregarle a cada cliente (p. ej. Arelis Visión), como el de Flow en DelegaWork. Holman: `ADMIN.tareas` → `/torre/tareas` (pestaña «Pendientes» del grupo Clientes). Sol: `CLUB.tareas` → `/ecos/panel/tareas` (Perfil → «Pendientes del equipo»; se abre aunque el club esté cerrado). Es el mismo tablero: columnas Por hacer → En curso → En revisión → Hecho (se arrastran o con el botón de la tarjeta), vista «Por cliente» con lo que falta y lo entregado, filtros por persona y cliente, notas del equipo por tarea. Lo hecho se ve dos semanas. El cliente es texto libre (hay clientes sin programa). Quién lo ve además de los admins: `hgg_tablero_equipo` por correo (Holman lo maneja abajo del tablero, «Quién ve este tablero»; arranca con el correo de Sol de la agenda). Su nombre en el tablero es el de esa lista, no el de su cuenta. Código: `src/lib/tareas.ts`, `src/components/tareas-tablero.tsx`, estilos `.tr-` en `src/styles/tareas.css`. Datos: `hgg_tareas`, `hgg_tarea_notas`, `hgg_tablero_equipo` (migración `20261218_hgg_tareas.sql`). Vista previa: `/ecos/preview/tareas` y `/ecos/preview/sol/tareas`.

## Contactos (CRM de WhatsApp)

`ADMIN.clientes` → `/torre/clientes`, pestaña Contactos: toda la agenda del celular de Holman como CRM. «Importar agenda» lee un .vcf (iCloud / app Contactos del Mac / Android) o un .csv (Google, Outlook, Excel con «,» o «;») en el navegador, muestra nuevos / repetidos / a completar y solo guarda al confirmar. Lo importado entra en la etapa `base` («En mi base», fuera del embudo de venta). Números sin «+» toman el indicativo elegido (57 por defecto); se compara por número y, si alguien ya estaba sin número, se le completa por nombre. Etiquetas libres (`etiquetas text[]`) por ficha o a varios seleccionados, filtro por etiqueta, mover de etapa y borrar en grupo. La lista pinta de a 100 y se lee por páginas de 1.000. Código: `src/lib/contactos.ts`, `src/lib/contactos-agenda.ts` (lector y plan de importación), `src/components/admin/contactos-view.tsx`. Datos: `hgg_contactos` (migraciones `20261029_hgg_contactos.sql` y `20261103_hgg_contactos_whatsapp.sql`). Vista previa: `/ecos/preview/clientes`.

## Mis contactos (CRM del embajador)

Desde nov 2026, en ECOS → Negocio, pestaña «Mis contactos» (`CLUB.contactos` → `/ecos/panel/negocio/contactos`): cada miembro sube la agenda de su celular (.csv de Google/Outlook/Excel o .vcf, mismo lector que la Torre: `src/lib/contactos-agenda.ts`) y trabaja su lista. Por contacto: tipo (persona/empresa), beneficio (texto libre con sugerencias: semana en el club, Sesión de Claridad, podcast…), estado (sin contactar, le escribí, interesado, tiene dudas, no entendió, por ahora no, ya compró) y activo/inactivo (inactivo = cambió de número o no tiene WhatsApp: se ve en gris y sale de la lista por defecto). Acciones en grupo sobre los seleccionados. Abrir el WhatsApp de alguien «sin contactar» lo pasa a «le escribí». Código: `src/lib/embajador-contactos.ts`, `src/club/pages/MisContactos.tsx`, estilos `.mc-` en `src/styles/ecos-recomendar.css`. Datos: `ecos_contactos` (migración `20261111_ecos_contactos_embajador.sql`): cada fila es de su dueño (`owner = auth.uid()`); ni otros miembros ni el admin la ven. Vista previa: `/ecos/preview/negocio/contactos`.

## Tarjetas digitales (desde nov 2026)

`/tarjeta/:slug` (hoy `/tarjeta/holman` y `/tarjeta/sol`; `/tarjeta` redirige a la de Holman) reemplaza a HiHello: foto, acciones de un toque (WhatsApp, llamar, correo, sitio), Sesión de Claridad, ECOS, podcast, redes, «Guardar contacto» (barra fija) que abre un `.vcf` estático con foto, «Compartir» (menú nativo del celular) y QR a pantalla completa (librería `qrcode`, se carga solo al abrirlo). Datos en `src/content/tarjetas.json`; página `src/pages/Tarjeta.tsx`, estilos `src/styles/tarjeta.css` (prefijo `.tj-`). **Al cambiar datos o foto de contacto, correr `node scripts/generar-tarjetas.mjs`** (rehace `public/tarjeta/<slug>.vcf`). Para sumar a alguien del equipo: entrada en el JSON + `public/tarjeta/<slug>-contacto.jpg` + script + entrada en `scripts/seo-routes.mjs` (noindex, fuera del sitemap, con su imagen `-og.jpg` de 1200×630). Clics: evento `tarjeta_click`; enlaces al sitio con `utm_source=tarjeta`. Campos opcionales: `tituloContacto` (cargo en el .vcf), `fotoPosicion`, `claridad` (texto de la Sesión de Claridad) y `referido` (código de embajador que se guarda al abrir la tarjeta; Sol = ECOS36).

## Club en pausa, pagos, medición y respaldo (27 dic 2026)

- **Club en pausa**: `ECOS.enPausa` (`src/lib/ecos.ts`) esconde el VIP, la prueba y el precio en el sitio y el panel, y dice que las clases vuelven pronto; el Básico sigue abierto. Va junto con `EN_PAUSA` de `supabase/functions/ecos-bienvenida`. Para reabrir: los dos en `false`, clases publicadas y los crons de avisos encendidos.
- **Pagos**: `stripe-webhook` marca el evento al final y responde 500 si no pudo guardar la venta, para que Stripe reintente. Un pago con precio distinto o producto retirado se guarda por lo cobrado con «REVISAR» en la nota. `ecos-webhook` solo cambia el acceso con la suscripción del club guardada en la ficha.
- **Medición**: eventos con `trackEvent`; los que GTM no reenvía van directo a GA4. Las páginas con código personal no cargan Analytics (`conCodigo()`). Nunca mandar nombres, correos ni teléfonos.
- **Respaldo**: `node scripts/respaldo-base.mjs` guarda la base cifrada en `~/Documents/5 Archivo/Respaldos de la base` (clave en el Llavero). No trae los archivos de Storage. El repositorio es público: ningún respaldo va a GitHub.

## Tests del coach

`ADMIN.test` → `/torre/test` es la página del panel que elige entre los dos tests; cada test se abre a pantalla completa (fuera de `AdminLayout`), solo roles `super`/`admin`. Lo que comparten (PDF, radar, campos) vive en `src/admin/test/compartido.tsx` y los estilos en `src/styles/test-autodescubrimiento.css` (prefijo `.tad-`).

**Test del patrón del dinero** (`ADMIN.testDinero` → `/torre/test/dinero`; en dev sin login `/dev/test-dinero`): tu raíz (lo que oyó, vio y vivió + termostato), 30 preguntas de seis patrones y la rueda de mentalidad (8 áreas). Basado en Eker y Klontz (notas en `libros/`, fuera de git); preguntas propias. Contenido y cálculo en `src/lib/test-dinero.ts`, informe de 4 hojas en `src/admin/test/InformeDinero.tsx`.

**Test de autodescubrimiento** (`ADMIN.testAutodescubrimiento` → `/torre/test/autodescubrimiento`): Rueda de la Vida (10 áreas) + 25 preguntas de las cinco heridas, que Holman marca en sesión. Pantalla completa (fuera de `AdminLayout`), solo roles `super`/`admin`. Contenido y cálculo en `src/lib/test-heridas.ts`; informe A4 de regalo en `src/admin/test/InformeTest.tsx`. Los dos informes se descargan como PDF directo en el navegador (html2canvas-pro + jsPDF, cargados solo al pulsar el botón). Las 25 preguntas son las del Word original de Holman (con R1, R3 y A3 cerradas). Nada va al servidor: cada borrador vive en `localStorage` con su propia clave. En `pnpm dev` se puede abrir sin login en `/dev/test`.

## Correos (email marketing)

`ADMIN.correos` → `/torre/correos`: redactar con vista previa (plantillas Carta, Bitácora del Elefante o HTML propio), prueba obligatoria de cada versión antes de enviar, contactos por lista (General, ECOS), historial de envíos y bloqueados. Todo pasa por la función `admin-correos` (la clave de Resend no toca el navegador; secret `RESEND_MARKETING_KEY` con Full access). Contactos, listas y envíos viven en Resend; en la base solo `hgg_correos_bloqueados` (migración `20261022_hgg_correos.sql`): un bloqueado no se puede agregar y antes de cada envío queda de baja en Resend. La lista ECOS se llena con «Sincronizar miembros de ECOS» (fichas no canceladas). Código: `src/lib/correos.ts` (plantillas y llamada), `src/components/admin/correos-view.tsx`. Vista previa sin Resend: `/ecos/preview/correos`. Los correos del club (bienvenida, avisos, recordatorios) no pasan por aquí.

## Tablero de números

En la portada de la Torre (`ADMIN.home`, lo único debajo del saludo; incluye la gráfica del año): meta de la etapa 1 (`ETAPA1` en `src/lib/tablero.ts`, $6.000–10.000 desde el 1 oct 2026), embudo (masterclass → cuentas de ECOS → Claridad agendadas → hechas → clientes), ingresos del periodo, ECOS hoy, «Qué atender» y «De dónde viene» (campaña por `utm_source`, embajador o directo). Lee `ecos_members`, `ecos_guests`, `hgg_citas`, `manual_sales` y `ecos_payments` con las policies del admin y calcula en el navegador. Las ventas de la tienda toman la fuente del primer contacto del mismo correo. Invitados y citas guardan la campaña en `campana` (migración `20261027_hgg_origen_campana.sql`; sin ella, todo cuenta como directo o embajador). Vista previa: `/ecos/preview/torre`. Los anuncios deben llevar `utm_medium=paid` y `utm_source=<red>`.

## Finanzas (proyección vs. real)

`ADMIN.finanzas` → `/torre/finanzas`: la plantilla financiera y comercial de Holman por mes. **Es el único lugar para anotar ventas y gastos** (Reportes se quitó en nov 2026; `/torre/reportes` redirige a «Ventas de la tienda», solo lectura). Pestañas visibles: Resumen, Ventas (botón «Registrar venta pagada»: forma corta que crea la venta real ya cobrada) y Gastos (= Costos); lo demás detrás de «Más». Las ventas reales cobradas suman en el Tablero salvo las marcadas `por_tienda` (ya llegan por Stripe a `manual_sales`). Pestañas Resumen («¿Se logró?» proyectado vs. real, meta mínima de ventas, capacidad de pago, datos que faltan), Flujo de caja semanal (Proyección / Real / Comparar), Ventas (proyectadas y reales; «Se cerró» crea la real y deja la proyección para comparar), Embajadores, Costos (presupuesto y real), Deudas (plan y pagado, prioridad avalancha) y Ajustes del mes («Crear el mes siguiente» arrastra embajadores, costos y deudas con su saldo al cierre). «Descargar Excel» arma en el navegador las cinco hojas con fórmulas vivas (ExcelJS, cargado solo al pulsar). Código: `src/lib/finanzas.ts` (cálculos y datos), `src/lib/finanzas-excel.ts`, `src/components/admin/finanzas-view.tsx`. Datos: `hgg_fin_periodos` y `hgg_fin_filas` (migración `20261030_hgg_finanzas.sql`).

- Son finanzas **personales** (incluye deudas): cada fila es de su dueño (`owner = auth.uid()` + `is_admin()`); ni otro admin las ve. El rol vendedor no ve el ítem del menú.
- Reglas: una venta se escribe una vez; vendido ≠ cobrado ≠ pendiente; el saldo real cuenta solo lo cobrado; las comisiones salen de Ventas (no de Costos) y se pagan al entrar el dinero; costo o cuota sin fecha → semana 1; abono sin fecha → última semana.
- Pagos por **enlace de pago de Stripe** (buy.stripe.com): desde el 23 nov 2026 `stripe-webhook` los guarda solos en `manual_sales` (`service_id = enlace-<plink>`, origen «Stripe (enlace de pago)») y avisa por correo; no se anotan otra vez en Finanzas. Desde el 14 dic 2026 también los **mensuales** (enlace con suscripción, hoy DelegaWork Básico $219/mes en la tienda: `ENLACE_DELEGAWORK_BASICO` en `tienda.tsx`): `invoice.paid` → `handleMensualDeEnlace`, una venta por mes. El enlace lleva `subscription_data.metadata.hgg_tipo = "enlace"` para que `ecos-webhook` no lo cuente como pago del club; todo enlace mensual nuevo debe llevarlo.
- Vista previa: `/ecos/preview/finanzas` (datos de ejemplo en `src/dev/finanzas-preview-data.ts`).

## Agenda en Apple Calendar (desde nov 2026)

Holman ve su semana en dos calendarios de Apple: **«HGG · Mi plan»** (bloques fijos: Biblia, gym, prospección, trabajo, servicio, cierre del día; se importa de `docs/agenda/hgg-mi-plan.ics`, se edita en Calendario) y **«HGG · Citas»** (suscripción que se actualiza sola cada ~10 min: sus citas, las de Zack —«Claridad (Zack) · …», sin alarma— y las clases de ECOS, cada una con su Zoom; el título lleva el motivo y la descripción qué ha comprado (`manual_sales`), si está en ECOS, quién la trajo, WhatsApp y enlace a la Torre). «Mi plan» va sin alarmas ni emojis. «Citas» sale de la función `agenda` por `GET ?calendario=<AGENDA_FEED_TOKEN>`; el enlace completo está en `docs/agenda/enlace-citas-privado.txt` (fuera de git). Sin el token correcto responde 404.

## Citas conjuntas Sol + Holman (dic 2026)

Sol agenda Sesiones de Claridad en las que están ella y Holman. Su enlace `/agendar?con=sol` ofrece solo las horas en que **los dos** están libres (su horario, que pone en el club → «Mi agenda», cruzado con el de Holman). La cita queda a nombre de Holman (**su Zoom**, el ilimitado) con Sol en `hgg_citas.acompanante`: bloquea a ambos, y el aviso y la invitación de calendario les llegan a los dos. La regla es `hgg_agenda_anfitriones.junto_a = 'holman'` (migración `20261202_hgg_agenda_cita_conjunta.sql`). Quien tiene `junto_a` no entra sola al turno de `/agendar`. Si Sol quiere su agenda individual con su Zoom, en Torre → Agenda → Equipo se cambia «Sus citas» a «Las da sola» (como Zack). La ficha tiene dos correos: «Le llega cada cita a» (avisos, `sol@holmanglobalgroup.com`) y «Entra al club con» (`correo_panel`, su cuenta de ECOS; abre «Mi agenda»). Sin Zoom propio: las conjuntas van por el de Holman. **Agenda individual** (sus clientes personales, por su Google Meet; migración `20261202_hgg_agenda_sala_propia.sql`): `/agendar?con=sol&individual=1` ofrece solo las horas de Sol y la cita es suya (`anfitrion = 'sol'`) con su sala fija (`zoom_fijo`, que acepta Zoho Meeting, Google Meet o Zoom; ella la pega en «Mi agenda» con `hgg_mi_sala_guardar`). Los correos dicen «Zoho Meeting», «Google Meet» o «Zoom» según el enlace. Vista previa: `/ecos/preview/sol/agenda`, `/ecos/preview/agenda`.

**Turno general** (9 dic 2026, migración `20261209_hgg_agenda_en_turno.sql`): `/agendar` sin `?con=` ofrece solo a quien tiene `en_turno` (hoy solo Holman: los referidos los cierra él). Zack sigue activo por su enlace `/agendar?con=zack`; cuando haya campañas se marca «Entra al turno de /agendar» en Torre → Agenda → Equipo. Una cita de alguien fuera del turno se reagenda solo con sus horas.

**Agenda directa vs. completa** (Claridad): con `?ref=` (embajador/fundador, también si ya estaba guardado) o `?con=` (alguien del equipo), `/agendar` pide solo nombre, correo y WhatsApp y termina en la confirmación, sin el paso del video (`/sesion-reservada`), ni en el correo ni en el recordatorio. Sin ninguno de los dos (la gente que Holman atiende por WhatsApp), sigue el camino completo con «¿Qué te gustaría lograr?» y el video.

## Deploy

El sitio es **100% estático** — todas las rutas se pre-renderizan a HTML en tiempo de build. Compatible con cualquier host estático:
- **Vercel**: `vercel --prod` o push a main
- **Netlify/Cloudflare**: Deploy de la carpeta `out` (si usas `next build` con output export)
- **Node Estándar**: `pnpm build && pnpm preview`

El sitio está listo para ser bilingüe pero es primariamente español. Sin librería i18n en uso actualmente.
