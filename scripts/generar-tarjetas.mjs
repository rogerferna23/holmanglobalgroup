// Genera el contacto descargable (.vcf, con foto adentro) de cada tarjeta
// digital de src/content/tarjetas.json → public/tarjeta/<slug>.vcf.
//
// Correrlo cada vez que cambie un dato o una foto de contacto:
//   node scripts/generar-tarjetas.mjs
//
// El .vcf es un archivo estático (no se arma en el navegador) para que el
// botón «Guardar contacto» funcione igual dentro de Instagram, WhatsApp o
// Safari: el celular lo abre y ofrece «Crear contacto» con la foto.
import { readFileSync, writeFileSync } from "node:fs";

const SITE = "https://holmanglobalgroup.com";
const raiz = new URL("../", import.meta.url);
const tarjetas = JSON.parse(readFileSync(new URL("src/content/tarjetas.json", raiz), "utf8"));

// Texto de vCard: se escapan \ , ; y saltos de línea.
const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");

// Las líneas de más de 75 bytes se doblan con CRLF + espacio (RFC 2426).
function doblar(linea) {
  const bytes = Buffer.from(linea, "utf8");
  if (bytes.length <= 75) return linea;
  const partes = [];
  let i = 0;
  let max = 75;
  while (i < bytes.length) {
    let fin = Math.min(i + max, bytes.length);
    // no partir un carácter UTF-8 por la mitad
    while (fin < bytes.length && (bytes[fin] & 0xc0) === 0x80) fin--;
    partes.push(bytes.subarray(i, fin).toString("utf8"));
    i = fin;
    max = 74; // las siguientes llevan el espacio inicial
  }
  return partes.join("\r\n ");
}

for (const t of tarjetas) {
  const foto = readFileSync(new URL(`public${t.fotoContacto}`, raiz)).toString("base64");
  const lineas = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(t.apellido)};${esc(t.nombre)};;;`,
    `FN:${esc(`${t.nombre} ${t.apellido}`)}`,
    `ORG:${esc(t.empresa)}`,
    `TITLE:${esc(t.tituloContacto ?? t.cargo)}`,
    `TEL;TYPE=CELL,VOICE:${t.telefono}`,
    `EMAIL;TYPE=INTERNET,WORK:${t.email}`,
    `item1.URL:${SITE}/tarjeta/${t.slug}`,
    "item1.X-ABLabel:Tarjeta digital",
    `URL;TYPE=WORK:${t.web}`,
    ...Object.entries(t.redes ?? {}).map(([red, url]) => `X-SOCIALPROFILE;TYPE=${red}:${url}`),
    `NOTE:${esc(`${t.lema} ${t.lemaDorado}\n${t.bio}`)}`,
    `PHOTO;ENCODING=b;TYPE=JPEG:${foto}`,
    "END:VCARD",
  ];
  const vcf = lineas.map(doblar).join("\r\n") + "\r\n";
  writeFileSync(new URL(`public/tarjeta/${t.slug}.vcf`, raiz), vcf);
  console.log(`✓ public/tarjeta/${t.slug}.vcf (${Math.round(vcf.length / 1024)} KB)`);
}
