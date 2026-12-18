// Copia el RPG de Holman (~/Documents/Claude/RPG - Corazón de Elefante) a
// public/rpg/ y lo conecta al club: la sesión del sitio (sin login propio),
// la base del club (rpg_progreso, life_study_entries, bucket life-estudio) y
// sin recordatorios (aún no hay función de push en el club).
//
// Correr después de cambiar algo en el RPG:  node scripts/rpg-al-panel.mjs
// Si una pieza no se encuentra, el script se detiene y no escribe nada.
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ORIGEN = join(homedir(), "Documents/Claude/RPG - Corazón de Elefante");
const DESTINO = fileURLToPath(new URL("../public/rpg/", import.meta.url));
const CLUB_URL = "https://ugaqokaqxyvuecyfcgso.supabase.co";

const env = readFileSync(new URL("../.env.local", import.meta.url), "utf8");
const CLUB_KEY = env.match(/^VITE_SUPABASE_ANON_KEY=(.+)$/m)?.[1]?.trim();
if (!CLUB_KEY) throw new Error("No encontré VITE_SUPABASE_ANON_KEY en .env.local");

let html = readFileSync(join(ORIGEN, "index.html"), "utf8");

function cambiar(antes, despues, { todas = false } = {}) {
  const n = html.split(antes).length - 1;
  if (n === 0) throw new Error(`No encontré: ${String(antes).slice(0, 80)}`);
  if (!todas && n > 1) throw new Error(`Aparece ${n} veces: ${String(antes).slice(0, 80)}`);
  html = todas ? html.split(antes).join(despues) : html.replace(antes, despues);
}
function cambiarRegex(re, despues) {
  if (!re.test(html)) throw new Error(`No encontré: ${re}`);
  html = html.replace(re, despues);
}

// 1. La base del club.
cambiarRegex(/const SUPA_URL = '[^']+';/, `const SUPA_URL = '${CLUB_URL}';`);
cambiarRegex(/const SUPA_KEY = '[^']+';/, `const SUPA_KEY = '${CLUB_KEY}';`);

// 2. La sesión es la del club: se lee de donde la guarda el sitio y la renueva el panel.
cambiarRegex(
  /\/\/ 🔒 Sesión:[\s\S]*?async function tokenValido\(\)\{[\s\S]*?\n\}\n/,
  `// 🔒 Sesión: la misma del club (el RPG vive dentro del panel). La renueva el panel.
const SESION_SITIO = 'hgg-auth';
let sesion = null;
function leerSesion(){
  try{ const d = JSON.parse(localStorage.getItem(SESION_SITIO) || 'null');
    sesion = d && d.access_token ? { access_token:d.access_token, expires_at:d.expires_at, user_id:d.user && d.user.id, email:d.user && d.user.email } : null;
  }catch(e){ sesion = null; }
  return sesion;
}
leerSesion();
function guardarSesion(){}
async function tokenValido(){
  leerSesion();
  if(sesion && sesion.expires_at - 30 > Date.now()/1000) return sesion.access_token;
  try{ if(window.parent && window.parent.hggRenovarSesion){ await window.parent.hggRenovarSesion(); leerSesion();
    if(sesion && sesion.expires_at - 30 > Date.now()/1000) return sesion.access_token; } }catch(e){}
  mostrarLogin(); return null;
}
`,
);

// 3. Su progreso: tabla rpg_progreso (una fila por cuenta, cada quien ve la suya).
cambiar("SUPA_URL + '/rest/v1/progreso',", "SUPA_URL + '/rest/v1/rpg_progreso?on_conflict=user_id',");
cambiar("SUPA_URL + '/rest/v1/progreso?usuario=eq.' + USUARIO + '&select=datos,actualizado'", "SUPA_URL + '/rest/v1/rpg_progreso?select=datos,actualizado'");

// 4. Estudio: mismas columnas que ECOS Life en el club.
cambiar("/rest/v1/study_entries", "/rest/v1/life_study_entries", { todas: true });
cambiar("/storage/v1/object/sign/estudio/", "/storage/v1/object/sign/life-estudio/");
cambiar("/storage/v1/object/estudio'", "/storage/v1/object/life-estudio'");
cambiar("/storage/v1/object/estudio/", "/storage/v1/object/life-estudio/");

// 5. Sin login propio: si no hay sesión, se le pide entrar al club.
cambiar(
  "function mostrarLogin(){ document.documentElement.classList.add('sin-sesion'); }",
  "function mostrarLogin(){ try{ window.top.location.href = '/ecos/entrar'; }catch(e){} }",
);
cambiarRegex(/function salir\(\)\{[\s\S]*?\n\}/, "function salir(){ try{ window.top.location.href = '/ecos/panel/yo'; }catch(e){} }");

// 6. Recordatorios apagados (el service worker del sitio es otro y no hay función de push en el club).
cambiar("async function recIniciar(){", "async function recIniciar(){ recEstado='cargando'; renderRecordatorios(); return;");

// 7. Dentro del panel no es una app aparte: sin manifiesto ni íconos de la raíz.
cambiar('<link rel="manifest" href="/manifest.webmanifest">\n', "");
cambiar('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">\n', "");
cambiar('href="/icon.svg"', 'href="/rpg/icon.svg"');
cambiar('href="/icon-192.png"', 'href="/rpg/icon-192.png"');

if (/wortpwuxajvihzdviabr/.test(html)) throw new Error("Quedó una referencia a la base vieja (holman-rpg)");

mkdirSync(DESTINO, { recursive: true });
writeFileSync(join(DESTINO, "index.html"), `<!-- Generado por scripts/rpg-al-panel.mjs desde el RPG de Holman. No editar aquí. -->\n${html}`);
cpSync(join(ORIGEN, "tembo"), join(DESTINO, "tembo"), { recursive: true });
for (const f of ["icon.svg", "icon-192.png"]) cpSync(join(ORIGEN, f), join(DESTINO, f));
console.log("Listo: public/rpg/index.html");
