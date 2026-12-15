# App ECOS: plan para unir ECOS Life y el club

15 dic 2026. La app se llama **ECOS**. Adentro van ECOS Life (hábitos, racha, metas, diario, Biblia, finanzas, Tembo) y el ECOS Business Club. Se cobra solo en el sitio con Stripe; la app no vende nada.

## Cómo está hoy

| | ECOS Life | Club (panel) |
|---|---|---|
| Código | `~/Documents/Claude/ECOS Life` (repo `ecos-life`) | este repo, `src/club/` |
| Stack | Vite + React 19 + TS + Supabase | igual |
| Base | Supabase **holman-rpg** (junto al RPG de Holman) | Supabase del sitio |
| Publicada en | ecos-life.vercel.app (Vercel Hobby, no comercial) | holmanglobalgroup.com/ecos/panel |
| Usuarios | ~10 probadoras | miembros de ECOS |

Como el stack es el mismo, ECOS Life no se rehace: su código se mueve a este repo y se conecta a la base del club.

## Choques que hay que resolver

1. **Tabla `profiles`**: existe en las dos bases con usos distintos (en el club guarda el rol). Las tablas de ECOS Life entran con prefijo `life_` (`life_profiles`, `life_habits`, `life_habit_logs`, `life_goals`, `life_journal_entries`, `life_movements`, `life_bible_readings`, `life_achievements`, `life_study_entries`, `life_push_subscriptions`, `life_notif_enviadas`). Bucket privado `life-estudio`.
2. **Trigger `handle_new_user`**: el de ECOS Life crea el perfil al registrarse; el del club asigna el rol `member` y no se toca. El perfil de ECOS Life se crea la primera vez que la persona abre «Hoy» (upsert desde la app).
3. **Borrar la cuenta**: ECOS Life lo tiene, el club no. Apple lo exige. En el club no basta con borrar el usuario: antes hay que cancelar su suscripción de Stripe. Va como función del servidor (`ecos-borrar-cuenta`).
4. **Dos sistemas de XP**: el club ya tiene nivel ECOS (`ecos_xp_events`) y ECOS Life calcula su XP con hábitos, metas y lecturas. Al principio cada uno sigue con el suyo; unirlos en un solo nivel es una fase aparte.
5. **Estilos**: ECOS Life trae sus propios tokens (Questrial + Josefin Sans). Se encierran bajo `.life-` para que no cambien el resto del sitio.

## Fases

### Fase 1. Base (diciembre) · HECHA el 15 dic 2026
- Migración `supabase/migrations/20261216_life_tablas.sql` en este repo: las tablas `life_*` con RLS de solo dueño, el bucket `life-estudio` y las tablas de recordatorios. Holman la corre en el SQL Editor del Supabase del club.
- Nada de lo que ya existe en el club cambia.

### Fase 2. Código dentro del panel (diciembre) · EN CURSO
- 15 dic 2026: ECOS Life ya está en `/ecos/panel/vida` (entrada «ECOS Life» del menú), con sus 5 pantallas, guardando en `life_*`. Falta el panel nuevo de 4 botones (Hoy, Aprender, Negocio, Yo; boceto: https://claude.ai/artifact/3QJe5GGYoJDX3nfR3QoLp8).
- El código de ECOS Life pasa a `src/life/` y su almacenamiento apunta a las tablas `life_*`.
- Rutas nuevas en `CLUB`: `/ecos/panel/hoy`, `/ecos/panel/metas`, `/ecos/panel/diario`, `/ecos/panel/areas`.
- «Hoy» queda primero en el menú del panel y abierto para **todas** las cuentas, también el Básico: es la parte gratis que hace que la app valga por sí sola.
- Vista previa sin Supabase: `/ecos/preview/hoy` (ECOS Life ya tiene modo local con datos en el navegador).

### Fase 3. Recordatorios (diciembre)
- La función `recordatorios` de ECOS Life pasa a la base del club como `life-recordatorios`, con sus llaves VAPID y su cron cada 5 minutos.
- Es web push mientras la app no esté en las tiendas; en la Fase 6 se cambia por notificaciones nativas.

### Fase 4. Pasar a las probadoras (pausa del club, 24 dic al 3 ene)
- Script que lee los datos de cada probadora en holman-rpg, la busca por correo en el club (o le crea la cuenta en el plan Básico) y copia sus hábitos, registros, metas, diario, finanzas, lecturas, logros y fotos de estudio.
- Entran sin contraseña, con el acceso por correo que ya usa el club.
- Holman avisa por WhatsApp con el enlace nuevo.

### Fase 5. Cerrar la ECOS Life vieja
- ecos-life.vercel.app redirige a holmanglobalgroup.com/ecos/panel/hoy.
- Las tablas de ECOS Life en holman-rpg se guardan un mes como respaldo y luego se borran. El RPG de Holman y su tabla `progreso` no se tocan.

### Panel de 4 botones (hecho en código el 15 dic 2026)
Hoy, Aprender, Negocio y Yo, con ECOS Life dentro de Hoy y de Yo. Ver CLAUDE.md.

### Fase 5b. El RPG de Holman dentro de la app (decidido 15 dic 2026)
ECOS Life es la base para todos. La cuenta de Holman tiene además los módulos que hoy solo están en su RPG (`~/Documents/Claude/RPG - Corazón de Elefante`, un solo index.html, Supabase holman-rpg), visibles solo para él:
- Música (piano, guitarra, batería, solfeo) y Ajedrez (aperturas, jugar).
- Misiones y Recompensas. Estadísticas.
- Finanzas completas: bolsillos con porcentaje, deudas con cuota y fecha, próximos pagos y la meta de ventas que lee las Finanzas de la Torre.
Luego se pasan sus datos del RPG (racha, escudos, historial, finanzas, lecturas) a su cuenta y deja de usar el RPG aparte. Mientras tanto sigue usando su RPG normal. Un módulo que sirva a la comunidad (p. ej. Finanzas completas) se puede abrir a todos o al VIP después.

### Fase 6. App en las tiendas (enero y febrero 2027)
- Cuentas de Apple (D-U-N-S de la LLC) y Google a nombre de la LLC.
- Empaquetar con **Capacitor**: un solo código para el sitio, Android y iPhone.
- Versión de tienda (`VITE_TIENDA=1`): sin precios, sin «Hazte VIP», sin «Empezar mis 7 días VIP» y sin enlaces a pagar. Los candados se quedan, sin llamado a comprar.
- Entrar con **código de 6 dígitos** por correo, además del enlace: dentro de una app el enlace mágico pide configurar Universal Links y App Links, y el código funciona desde el primer día.
- Notificaciones nativas: recordatorios de hábitos y avisos de clase.
- Botón «Borrar mi cuenta» en Mi cuenta.
- Política de privacidad actualizada con lo de ECOS Life.
- Prueba con las probadoras (TestFlight y prueba cerrada de Google) y luego se manda a revisión.

### Después
- Un solo nivel ECOS que sume lo del club y lo de ECOS Life.
- Widget del celular tipo Duolingo (racha del día).

## Lo que necesita Holman

- Fase 1: correr el SQL en el Supabase del club.
- Fase 3: crear las llaves VAPID como secretos en Supabase (se le pasan listas para pegar).
- Fase 4: la lista de probadoras con su correo y el OK para que queden en el Básico (les llegan los correos del club).
- Fase 6: D-U-N-S y las dos cuentas de desarrollador.
