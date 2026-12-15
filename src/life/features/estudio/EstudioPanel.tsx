import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Field, Sheet } from '../../components/ui';
import { useAppData } from '../../lib/AppData';
import { newId, nowIso, todayKey, parseKey } from '../../lib/dates';
import { comprimirImagen, crearEstudioStore, type Estudio, type EstudioStore } from './estudioStore';
import './estudio.css';

const MAX_FOTOS = 6;
const MAX_LINKS = 8;

function fechaBonita(key: string): string {
  return parseKey(key).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

function normalizarLink(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  const conProto = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(conProto);
    return u.hostname.includes('.') ? u.toString() : null;
  } catch {
    return null;
  }
}

function dominio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Miniatura que pide su URL (firmada) al abrirse. */
function Foto({ store, ruta, onQuitar }: { store: EstudioStore; ruta: string; onQuitar?: () => void }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let vivo = true;
    store
      .urlImagen(ruta)
      .then((u) => vivo && setUrl(u))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [store, ruta]);
  return (
    <span className="es-foto">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" aria-label="Ver imagen completa">
          <img src={url} alt="" loading="lazy" />
        </a>
      ) : (
        <span className="es-foto-cargando" aria-hidden="true" />
      )}
      {onQuitar && (
        <button type="button" className="es-foto-quitar" onClick={onQuitar} aria-label="Quitar imagen">
          ✕
        </button>
      )}
    </span>
  );
}

/** "Mi estudio personal": historial de estudios con notas, links e imágenes. */
export default function EstudioPanel() {
  const { profile } = useAppData();
  const store = useMemo(() => (profile ? crearEstudioStore(profile.id) : null), [profile]);
  const [lista, setLista] = useState<Estudio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<{ estudio?: Estudio } | null>(null);
  const [buscar, setBuscar] = useState('');

  async function cargar() {
    if (!store) return;
    try {
      setLista(await store.listar());
      setError(null);
    } catch {
      setError('No se pudo cargar tu estudio personal. Revisa tu conexión.');
      setLista([]);
    }
  }

  useEffect(() => {
    void cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  if (!store) return null;

  const q = buscar.trim().toLowerCase();
  const visibles = (lista ?? []).filter((e) => !q || e.titulo.toLowerCase().includes(q) || e.notas.toLowerCase().includes(q));

  return (
    <Card title="Mi estudio personal">
      <p className="ui-muted">Guarda lo que estudias: notas, links y fotos de tus apuntes. Te queda de registro para repasar.</p>
      <Button block onClick={() => setAbierto({})}>
        + Nuevo registro de estudio
      </Button>
      {error && <p className="core-error">{error}</p>}
      {lista && lista.length > 4 && (
        <input className="ui-input" placeholder="Buscar en mi estudio…" value={buscar} onChange={(e) => setBuscar(e.target.value)} aria-label="Buscar en mi estudio" />
      )}
      {lista === null ? (
        <p className="ui-muted">Cargando…</p>
      ) : lista.length === 0 ? (
        <p className="ui-muted">Aún no tienes registros. Empieza con lo que estudiaste hoy.</p>
      ) : (
        <ul className="es-lista">
          {visibles.map((e) => (
            <li key={e.id}>
              <button type="button" className="es-item" onClick={() => setAbierto({ estudio: e })}>
                <span className="es-item-fecha">{fechaBonita(e.fecha)}</span>
                <span className="es-item-titulo">{e.titulo}</span>
                {e.notas && <span className="es-item-notas">{e.notas}</span>}
                {(e.links.length > 0 || e.imagenes.length > 0) && (
                  <span className="es-item-extra">
                    {e.links.length > 0 && <span>🔗 {e.links.length}</span>}
                    {e.imagenes.length > 0 && <span>🖼️ {e.imagenes.length}</span>}
                  </span>
                )}
              </button>
            </li>
          ))}
          {visibles.length === 0 && <li className="ui-muted">Nada coincide con “{buscar}”.</li>}
        </ul>
      )}
      {abierto && (
        <EstudioSheet
          store={store}
          estudio={abierto.estudio}
          onClose={() => setAbierto(null)}
          onGuardado={() => {
            setAbierto(null);
            void cargar();
          }}
        />
      )}
    </Card>
  );
}

function EstudioSheet({
  store,
  estudio,
  onClose,
  onGuardado,
}: {
  store: EstudioStore;
  estudio?: Estudio;
  onClose: () => void;
  onGuardado: () => void;
}) {
  const [fecha, setFecha] = useState(estudio?.fecha ?? todayKey());
  const [titulo, setTitulo] = useState(estudio?.titulo ?? '');
  const [notas, setNotas] = useState(estudio?.notas ?? '');
  const [links, setLinks] = useState<string[]>(estudio?.links ?? []);
  const [nuevoLink, setNuevoLink] = useState('');
  const [imagenes, setImagenes] = useState<string[]>(estudio?.imagenes ?? []);
  const [subiendo, setSubiendo] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  // Imágenes subidas en esta edición: si se cancela, se borran para no dejar basura.
  const nuevas = useRef<string[]>([]);
  // Imágenes que se quitaron: se borran del almacenamiento solo al guardar.
  const quitadas = useRef<string[]>([]);
  const inputFotos = useRef<HTMLInputElement>(null);

  function cerrar() {
    nuevas.current.forEach((r) => void store.borrarImagen(r));
    onClose();
  }

  function agregarLink() {
    const l = normalizarLink(nuevoLink);
    if (!l) return setErr('Ese link no parece válido. Ej.: jw.org/es/biblioteca');
    if (links.length >= MAX_LINKS) return setErr(`Máximo ${MAX_LINKS} links por registro.`);
    setLinks([...links, l]);
    setNuevoLink('');
    setErr(null);
  }

  async function agregarFotos(files: FileList | null) {
    if (!files?.length) return;
    const espacio = MAX_FOTOS - imagenes.length;
    const elegidas = Array.from(files).slice(0, Math.max(0, espacio));
    if (elegidas.length < files.length) setErr(`Máximo ${MAX_FOTOS} imágenes por registro.`);
    setSubiendo((n) => n + elegidas.length);
    for (const f of elegidas) {
      try {
        const blob = await comprimirImagen(f);
        const ruta = await store.subirImagen(blob);
        nuevas.current.push(ruta);
        setImagenes((l) => [...l, ruta]);
      } catch {
        setErr('No se pudo subir una imagen. Intenta de nuevo.');
      } finally {
        setSubiendo((n) => n - 1);
      }
    }
    if (inputFotos.current) inputFotos.current.value = '';
  }

  function quitarFoto(ruta: string) {
    setImagenes((l) => l.filter((r) => r !== ruta));
    if (nuevas.current.includes(ruta)) {
      nuevas.current = nuevas.current.filter((r) => r !== ruta);
      void store.borrarImagen(ruta);
    } else quitadas.current.push(ruta);
  }

  async function guardar() {
    if (!titulo.trim()) return setErr('Escribe un título o tema.');
    // Si dejó un link escrito sin tocar "Agregar", lo incluimos.
    const pendiente = normalizarLink(nuevoLink);
    const todosLinks = pendiente && !links.includes(pendiente) ? [...links, pendiente] : links;
    setBusy(true);
    setErr(null);
    try {
      await store.guardar({
        id: estudio?.id ?? newId(),
        fecha,
        titulo: titulo.trim().slice(0, 120),
        notas: notas.slice(0, 10000),
        links: todosLinks.slice(0, MAX_LINKS),
        imagenes,
        creadoEn: estudio?.creadoEn ?? nowIso(),
      });
      quitadas.current.forEach((r) => void store.borrarImagen(r));
      nuevas.current = [];
      onGuardado();
    } catch {
      setErr('No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
      setBusy(false);
    }
  }

  async function borrar() {
    if (!estudio) return;
    setBusy(true);
    try {
      nuevas.current.forEach((r) => void store.borrarImagen(r));
      await store.borrar({ ...estudio, imagenes: [...estudio.imagenes] });
      onGuardado();
    } catch {
      setErr('No se pudo borrar. Intenta de nuevo.');
      setBusy(false);
    }
  }

  return (
    <Sheet title={estudio ? 'Mi estudio' : 'Nuevo registro de estudio'} onClose={cerrar}>
      <Field label="Fecha">
        {(id) => <input id={id} className="ui-input" type="date" value={fecha} max={todayKey()} onChange={(e) => setFecha(e.target.value || todayKey())} />}
      </Field>
      <Field label="Título o tema">
        {(id) => (
          <input
            id={id}
            className="ui-input"
            value={titulo}
            maxLength={120}
            placeholder="Ej. La Atalaya: cómo ser feliz"
            onChange={(e) => setTitulo(e.target.value)}
          />
        )}
      </Field>
      <Field label="Notas">
        {(id) => (
          <textarea
            id={id}
            className="ui-input es-notas"
            value={notas}
            maxLength={10000}
            placeholder="Lo que aprendiste, textos clave, preguntas, cómo aplicarlo…"
            onChange={(e) => setNotas(e.target.value)}
          />
        )}
      </Field>

      <div className="ui-field">
        <span className="core-field-label">Links</span>
        {links.length > 0 && (
          <ul className="es-links">
            {links.map((l) => (
              <li key={l}>
                <a href={l} target="_blank" rel="noopener noreferrer">
                  🔗 {dominio(l)}
                </a>
                <button type="button" onClick={() => setLinks(links.filter((x) => x !== l))} aria-label="Quitar link">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="es-link-nuevo">
          <input
            className="ui-input"
            inputMode="url"
            placeholder="Pega un link (ej. jw.org/…)"
            value={nuevoLink}
            onChange={(e) => setNuevoLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                agregarLink();
              }
            }}
            aria-label="Nuevo link"
          />
          <Button variant="ghost" onClick={agregarLink} disabled={!nuevoLink.trim()}>
            Agregar
          </Button>
        </div>
      </div>

      <div className="ui-field">
        <span className="core-field-label">Imágenes</span>
        {(imagenes.length > 0 || subiendo > 0) && (
          <div className="es-fotos">
            {imagenes.map((r) => (
              <Foto key={r} store={store} ruta={r} onQuitar={() => quitarFoto(r)} />
            ))}
            {Array.from({ length: subiendo }).map((_, i) => (
              <span key={`s${i}`} className="es-foto">
                <span className="es-foto-cargando" aria-label="Subiendo imagen" />
              </span>
            ))}
          </div>
        )}
        {imagenes.length < MAX_FOTOS && (
          <label className="ui-btn ui-btn-ghost es-subir">
            🖼️ Agregar fotos o capturas
            <input ref={inputFotos} type="file" accept="image/*" multiple hidden onChange={(e) => void agregarFotos(e.target.files)} />
          </label>
        )}
      </div>

      {err && (
        <p className="core-error" role="alert">
          {err}
        </p>
      )}

      <Button block onClick={() => void guardar()} disabled={busy || subiendo > 0}>
        {busy ? 'Guardando…' : subiendo > 0 ? 'Subiendo imágenes…' : estudio ? 'Guardar cambios' : 'Guardar registro'}
      </Button>

      {estudio &&
        (!confirmarBorrar ? (
          <Button variant="ghost" block onClick={() => setConfirmarBorrar(true)} disabled={busy}>
            Borrar este registro
          </Button>
        ) : (
          <div className="core-confirm" role="alert">
            <p>¿Borrar “{estudio.titulo}” con sus notas, links e imágenes? No se puede deshacer.</p>
            <div className="core-confirm-actions">
              <Button variant="ghost" onClick={() => setConfirmarBorrar(false)} disabled={busy}>
                Cancelar
              </Button>
              <Button variant="danger" onClick={() => void borrar()} disabled={busy}>
                Sí, borrar
              </Button>
            </div>
          </div>
        ))}
    </Sheet>
  );
}
