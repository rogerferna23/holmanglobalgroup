import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Tema } from '../../lib/types';

export type TemaAplicado = 'oscuro' | 'claro';

/** Color de acento que cada persona elige. Se guarda en este dispositivo. */
export type Acento = 'dorado' | 'esmeralda' | 'zafiro' | 'rosa' | 'amatista';
export const ACENTOS: { id: Acento; nombre: string; color: string }[] = [
  { id: 'dorado', nombre: 'Dorado', color: '#F0B800' },
  { id: 'esmeralda', nombre: 'Esmeralda', color: '#2FCB8A' },
  { id: 'zafiro', nombre: 'Zafiro', color: '#5B97FF' },
  { id: 'rosa', nombre: 'Rosa cuarzo', color: '#F27BA8' },
  { id: 'amatista', nombre: 'Amatista', color: '#A88BFF' },
];
const CLAVE_ACENTO = 'ecos-acento';

function acentoGuardado(): Acento {
  try {
    const v = localStorage.getItem(CLAVE_ACENTO);
    return ACENTOS.some((a) => a.id === v) ? (v as Acento) : 'dorado';
  } catch {
    return 'dorado';
  }
}

interface ThemeCtx {
  pref: Tema;
  aplicado: TemaAplicado;
  setPref: (t: Tema) => void;
  acento: Acento;
  setAcento: (a: Acento) => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

/** Tema aplicado ahora mismo (lo lee areaColor sin necesitar el contexto). */
let temaActual: TemaAplicado = 'oscuro';
export function temaAplicadoAhora(): TemaAplicado {
  return temaActual;
}

function systemTheme(): TemaAplicado {
  if (typeof window === 'undefined' || !window.matchMedia) return 'oscuro';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro';
}

/** Aplica el tema en <html data-theme>. 'sistema' sigue al sistema operativo en vivo. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPref] = useState<Tema>('sistema');
  const [sistema, setSistema] = useState<TemaAplicado>(systemTheme);
  const [acento, setAcentoState] = useState<Acento>(acentoGuardado);

  function setAcento(a: Acento) {
    setAcentoState(a);
    try {
      localStorage.setItem(CLAVE_ACENTO, a);
    } catch {
      /* sin almacenamiento: dura hasta recargar */
    }
  }

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => setSistema(mq.matches ? 'claro' : 'oscuro');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const aplicado: TemaAplicado = pref === 'sistema' ? sistema : pref;

  // Se anota durante el render para que areaColor() ya lea el tema nuevo en este mismo render.
  temaActual = aplicado;

  // Dentro del sitio el tema y el acento van en el envoltorio .life-root (no en <html>),
  // para no cambiar el resto de la página.
  return (
    <Ctx.Provider value={{ pref, aplicado, setPref, acento, setAcento }}>
      <div className="life-root" data-theme={aplicado} data-acento={acento === 'dorado' ? undefined : acento}>
        {children}
      </div>
    </Ctx.Provider>
  );
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme debe usarse dentro de <ThemeProvider>');
  return v;
}
