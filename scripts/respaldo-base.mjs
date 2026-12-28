/**
 * Copia de seguridad de la base del club, cifrada, en este Mac.
 *
 *   node scripts/respaldo-base.mjs                 hace la copia
 *   node scripts/respaldo-base.mjs --ver ARCHIVO   la abre y cuenta qué trae
 *   node scripts/respaldo-base.mjs --abrir ARCHIVO SALIDA.json   la descifra para restaurar
 *
 * Reemplaza al respaldo de GitHub Actions (dic 2026): ese repositorio es
 * público y la copia quedaba sin cifrar.
 *
 * Solo LEE la base (`supabase db query --read-only`, con la sesión del CLI que
 * ya está abierta en el Mac). Trae todas las tablas de `public` y las cuentas
 * (sin contraseñas: al restaurar se entra con el botón del correo). La
 * estructura está en supabase/migrations. NO trae los archivos de Storage
 * (actas, entregables, fotos).
 *
 * La clave vive en el Llavero del Mac («HGG respaldo de la base»). Sin ella la
 * copia no se abre: hay que guardarla también en otro lugar.
 */
import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const PROYECTO = "ugaqokaqxyvuecyfcgso";
const CARPETA = process.env.HGG_RESPALDOS || join(homedir(), "Documents/5 Archivo/Respaldos de la base");
const LLAVERO = "HGG respaldo de la base";
const GUARDAR = 26; // semanas
const MARCA = Buffer.from("HGGRESP1");

function clave(crear) {
  if (process.env.HGG_RESPALDO_CLAVE) return process.env.HGG_RESPALDO_CLAVE;
  try {
    return execFileSync("security", ["find-generic-password", "-s", LLAVERO, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    if (!crear) throw new Error(`No está la clave «${LLAVERO}» en el Llavero.`);
    const nueva = randomBytes(24).toString("base64url");
    execFileSync("security", ["add-generic-password", "-a", "hgg", "-s", LLAVERO, "-w", nueva]);
    console.log(`Clave nueva guardada en el Llavero: «${LLAVERO}». Cópiala también en tu app Contraseñas.`);
    return nueva;
  }
}

function cifrar(datos) {
  const sal = randomBytes(16), iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", scryptSync(clave(true), sal, 32), iv);
  const cuerpo = Buffer.concat([c.update(gzipSync(datos)), c.final()]);
  return Buffer.concat([MARCA, sal, iv, c.getAuthTag(), cuerpo]);
}

function descifrar(b) {
  if (!b.subarray(0, 8).equals(MARCA)) throw new Error("Ese archivo no es un respaldo.");
  const d = createDecipheriv("aes-256-gcm", scryptSync(clave(false), b.subarray(8, 24), 32), b.subarray(24, 36));
  d.setAuthTag(b.subarray(36, 52));
  return gunzipSync(Buffer.concat([d.update(b.subarray(52)), d.final()]));
}

const limpio = mkdtempSync(join(tmpdir(), "hgg-respaldo-"));
function consulta(sql) {
  // Desde una carpeta vacía, para que el CLI no lea la configuración del repo.
  const out = execFileSync("npx", ["-y", "supabase", "db", "query", "--read-only", "--agent", "yes", `--remote=${PROYECTO}`, sql], {
    cwd: limpio, encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], timeout: 180_000,
  });
  return JSON.parse(out.slice(out.indexOf("{"))).rows;
}

function resumen(r) {
  const tablas = Object.entries(r.tablas);
  const filas = tablas.reduce((t, [, f]) => t + f.length, 0);
  return `${tablas.length} tablas, ${filas} filas y ${r.cuentas.length} cuentas (${r.fecha})`;
}

function respaldar() {
  const nombres = consulta("select tablename from pg_tables where schemaname = 'public' order by 1").map((x) => x.tablename);
  if (nombres.length < 10) throw new Error("La base respondió con muy pocas tablas: no se guarda la copia.");
  const partes = nombres.map((n) => {
    const id = n.replaceAll('"', '""'), txt = n.replaceAll("'", "''");
    return `select '${txt}' t, coalesce((select jsonb_agg(to_jsonb(x)) from public."${id}" x), '[]'::jsonb) f`;
  });
  const tablas = {};
  // Una sola consulta: todas las tablas quedan del mismo instante.
  for (const { t, f } of consulta(partes.join(" union all "))) tablas[t] = typeof f === "string" ? JSON.parse(f) : f;
  const faltan = nombres.filter((n) => !tablas[n]);
  if (faltan.length) throw new Error(`Faltaron tablas: ${faltan.join(", ")}`);
  const cuentas = consulta("select id, email, phone, created_at, email_confirmed_at, last_sign_in_at, raw_user_meta_data, raw_app_meta_data from auth.users");

  const fecha = new Date().toISOString();
  const r = { version: 1, proyecto: PROYECTO, fecha, tablas, cuentas };
  mkdirSync(CARPETA, { recursive: true, mode: 0o700 });
  const archivo = join(CARPETA, `base-${fecha.slice(0, 10)}.hgg`);
  writeFileSync(archivo, cifrar(Buffer.from(JSON.stringify(r))), { mode: 0o600 });

  // Se abre lo recién guardado: una copia que no se puede leer no sirve.
  const leido = JSON.parse(descifrar(readFileSync(archivo)));
  if (resumen(leido) !== resumen(r)) throw new Error("La copia guardada no coincide con la base.");
  console.log(`Copia lista y comprobada: ${resumen(leido)}, ${Math.round(statSync(archivo).size / 1024)} KB\n${archivo}`);

  const viejas = readdirSync(CARPETA).filter((f) => /^base-\d{4}-\d\d-\d\d\.hgg$/.test(f)).sort().slice(0, -GUARDAR);
  for (const f of viejas) rmSync(join(CARPETA, f));
}

try {
  const [modo, archivo, salida] = process.argv.slice(2);
  if (!modo) respaldar();
  else if (modo === "--ver" && archivo) console.log(resumen(JSON.parse(descifrar(readFileSync(archivo)))));
  else if (modo === "--abrir" && archivo && salida && !existsSync(salida)) writeFileSync(salida, descifrar(readFileSync(archivo)), { mode: 0o600 });
  else throw new Error("Uso: respaldo-base.mjs [--ver ARCHIVO | --abrir ARCHIVO SALIDA.json]");
} catch (e) {
  // Sin volcar la salida del CLI: podría traer datos de clientes.
  console.error("No se pudo:", String(e.message).split("\n")[0].slice(0, 200));
  process.exitCode = 1;
} finally {
  rmSync(limpio, { recursive: true, force: true });
}
