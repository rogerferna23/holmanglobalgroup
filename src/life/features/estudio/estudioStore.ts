import { usaSupabase } from '../../lib/backend';
import { getSupabase } from '../../lib/supabaseClient';
import { newId } from '../../lib/dates';

/** Un registro de "Mi estudio personal". */
export interface Estudio {
  id: string;
  fecha: string; // YYYY-MM-DD
  titulo: string;
  notas: string;
  links: string[];
  /** Rutas de las imágenes (en Supabase: "<user_id>/<archivo>.webp"; en modo local: "local:<id>"). */
  imagenes: string[];
  creadoEn: string;
}

export interface EstudioStore {
  listar(): Promise<Estudio[]>;
  guardar(e: Estudio): Promise<void>;
  borrar(e: Estudio): Promise<void>;
  subirImagen(img: Blob): Promise<string>;
  borrarImagen(ruta: string): Promise<void>;
  urlImagen(ruta: string): Promise<string>;
  /** Borra todas las imágenes de la persona (al eliminar la cuenta). */
  borrarTodo(): Promise<void>;
}

const BUCKET = 'life-estudio';

interface Fila {
  id: string;
  fecha: string;
  titulo: string;
  notas: string;
  links: string[] | null;
  imagenes: string[] | null;
  creado_en: string;
}

function supabaseStore(userId: string): EstudioStore {
  const sb = getSupabase();
  const urls = new Map<string, { url: string; vence: number }>();
  return {
    async listar() {
      const { data, error } = await sb
        .from('life_study_entries')
        .select('id, fecha, titulo, notas, links, imagenes, creado_en')
        .order('fecha', { ascending: false })
        .order('creado_en', { ascending: false });
      if (error) throw error;
      return (data as Fila[]).map((r) => ({
        id: r.id,
        fecha: r.fecha,
        titulo: r.titulo,
        notas: r.notas,
        links: r.links ?? [],
        imagenes: r.imagenes ?? [],
        creadoEn: r.creado_en,
      }));
    },
    async guardar(e) {
      const { error } = await sb.from('life_study_entries').upsert({
        id: e.id,
        user_id: userId,
        fecha: e.fecha,
        titulo: e.titulo,
        notas: e.notas,
        links: e.links,
        imagenes: e.imagenes,
        creado_en: e.creadoEn,
      });
      if (error) throw error;
    },
    async borrar(e) {
      if (e.imagenes.length) await sb.storage.from(BUCKET).remove(e.imagenes);
      const { error } = await sb.from('life_study_entries').delete().eq('id', e.id);
      if (error) throw error;
    },
    async subirImagen(img) {
      const tipo = img.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
      const ruta = `${userId}/${newId()}.${tipo === 'image/jpeg' ? 'jpg' : 'webp'}`;
      const { error } = await sb.storage.from(BUCKET).upload(ruta, img, { contentType: tipo, upsert: false });
      if (error) throw error;
      return ruta;
    },
    async borrarImagen(ruta) {
      await sb.storage.from(BUCKET).remove([ruta]);
    },
    async urlImagen(ruta) {
      const c = urls.get(ruta);
      if (c && c.vence > Date.now()) return c.url;
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(ruta, 3600);
      if (error || !data) throw error ?? new Error('sin url');
      urls.set(ruta, { url: data.signedUrl, vence: Date.now() + 50 * 60 * 1000 });
      return data.signedUrl;
    },
    async borrarTodo() {
      const { data } = await sb.storage.from(BUCKET).list(userId, { limit: 1000 });
      const rutas = (data ?? []).map((f) => `${userId}/${f.name}`);
      if (rutas.length) await sb.storage.from(BUCKET).remove(rutas);
    },
  };
}

/** Modo local (sin Supabase): todo queda en este navegador. */
function localStore(userId: string): EstudioStore {
  const clave = `ecos.v1.${userId}.estudio`;
  const claveImg = (id: string) => `ecos.v1.${userId}.estudio-img.${id}`;
  const leer = (): Estudio[] => {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? '[]');
    } catch {
      return [];
    }
  };
  const escribir = (l: Estudio[]) => localStorage.setItem(clave, JSON.stringify(l));
  const ordenar = (l: Estudio[]) => [...l].sort((a, b) => (a.fecha === b.fecha ? (a.creadoEn < b.creadoEn ? 1 : -1) : a.fecha < b.fecha ? 1 : -1));
  return {
    async listar() {
      return ordenar(leer());
    },
    async guardar(e) {
      escribir([...leer().filter((x) => x.id !== e.id), e]);
    },
    async borrar(e) {
      e.imagenes.forEach((r) => localStorage.removeItem(claveImg(r.replace('local:', ''))));
      escribir(leer().filter((x) => x.id !== e.id));
    },
    async subirImagen(img) {
      const id = newId();
      const dataUrl = await new Promise<string>((res, rej) => {
        const fr = new FileReader();
        fr.onload = () => res(String(fr.result));
        fr.onerror = () => rej(fr.error);
        fr.readAsDataURL(img);
      });
      localStorage.setItem(claveImg(id), dataUrl);
      return `local:${id}`;
    },
    async borrarImagen(ruta) {
      localStorage.removeItem(claveImg(ruta.replace('local:', '')));
    },
    async urlImagen(ruta) {
      return localStorage.getItem(claveImg(ruta.replace('local:', ''))) ?? '';
    },
    async borrarTodo() {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(`ecos.v1.${userId}.estudio-img.`))
        .forEach((k) => localStorage.removeItem(k));
    },
  };
}

export function crearEstudioStore(userId: string): EstudioStore {
  return usaSupabase() ? supabaseStore(userId) : localStore(userId);
}

/** Achica la foto (máx. 1280 px) y la pasa a WebP para que pese poco. */
export async function comprimirImagen(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const escala = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * escala);
  const h = Math.round(bmp.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.8));
  if (blob && blob.type === 'image/webp') return blob;
  // Safari viejo no genera WebP: usa JPEG.
  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo procesar la imagen'))), 'image/jpeg', 0.85));
}
