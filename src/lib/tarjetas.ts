// Tarjetas digitales del equipo de HGG (/tarjeta/:slug). Los datos viven en
// src/content/tarjetas.json; los usa también scripts/generar-tarjetas.mjs para
// armar el contacto descargable (.vcf). Para agregar a alguien: una entrada en
// el JSON + su foto de contacto en public/tarjeta/ + correr el script.
import data from "@/content/tarjetas.json";
import { SITE } from "@/lib/config";

export type Tarjeta = {
  slug: string;
  nombre: string;
  apellido: string;
  cargo: string;
  rol?: string;
  empresa: string;
  lema: string;
  lemaDorado: string;
  bio: string;
  /** Foto vertical del encabezado. */
  foto: string;
  /** Foto cuadrada (JPG) que va dentro del .vcf. */
  fotoContacto: string;
  telefono: string;
  telefonoVisible: string;
  /** Número para wa.me, sin «+». */
  whatsapp: string;
  email: string;
  web: string;
  redes: { instagram?: string; youtube?: string; spotify?: string };
  /** Cargo que queda en el contacto guardado (.vcf); si falta, `cargo`. */
  tituloContacto?: string;
  /** Encuadre de la foto del encabezado (CSS object-position). */
  fotoPosicion?: string;
  /** Texto bajo «Sesión de Claridad»; si falta, el de Holman. */
  claridad?: string;
  /** Código de embajador que se guarda al abrir su tarjeta (si no hay otro). */
  referido?: string;
};

export const TARJETAS = data as Tarjeta[];

export function tarjetaDe(slug: string): Tarjeta | undefined {
  return TARJETAS.find((t) => t.slug === slug.toLowerCase());
}

export function urlTarjeta(slug: string): string {
  return `${SITE.url}/tarjeta/${slug}`;
}
