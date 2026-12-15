import { useEffect, useRef, useState } from 'react';
import { useAppData } from '../../lib/AppData';
import { todayKey, parseKey } from '../../lib/dates';
import type { Habit } from '../../lib/types';
import { EVENTO_TEMBO, type AvisoTembo } from './eventos';
import './tembo.css';

/**
 * Tembo, la mascota de ECOS Life. Mira cómo va tu día y cambia de ánimo:
 * triste si no has leído la Biblia, feliz cuando marcas algo, preocupado si tu racha
 * está en riesgo de noche, dormido en tus días de descanso…
 *
 * Cada ánimo tiene su imagen en public/tembo/<animo>.webp (arte hecho con IA por Holman).
 */

export type Animo = 'animado' | 'feliz' | 'celebrando' | 'orgulloso' | 'triste' | 'preocupado' | 'durmiendo' | 'extranando';

const ANIMOS: Animo[] = ['animado', 'feliz', 'celebrando', 'orgulloso', 'triste', 'preocupado', 'durmiendo', 'extranando'];
const imagen = (a: Animo) => `/tembo/${a}.webp?v=2`;

// Precarga todas las caras para que el cambio de ánimo sea instantáneo.
if (typeof window !== 'undefined') {
  for (const a of ANIMOS) {
    const img = new Image();
    img.src = imagen(a);
  }
}

const PATRON_BIBLIA = /biblia|b[ií]blic/i;

function azar<T>(lista: T[]): T {
  return lista[Math.floor(Math.random() * lista.length)];
}

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

interface Props {
  deHoy: Habit[];
  completos: number;
  racha: number;
  /** Ayer un escudo salvó la racha. */
  salvadoAyer?: boolean;
}

export function Tembo({ deHoy, completos, racha, salvadoAyer = false }: Props) {
  const { profile, logs } = useAppData();
  const nombre = profile?.nombre?.split(' ')[0] || '';
  const hoy = todayKey();
  const [reaccion, setReaccion] = useState<{ animo: Animo; texto: string } | null>(null);
  const [toque, setToque] = useState(0);
  const [vez, setVez] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  function reaccionar(animo: Animo, texto: string, ms = 3200) {
    window.clearTimeout(timer.current);
    setReaccion({ animo, texto });
    setVez((n) => n + 1);
    timer.current = window.setTimeout(() => setReaccion(null), ms);
  }

  // Reacciona a lo que pasa en la app: marcar un hábito, leer la Biblia, subir de nivel.
  useEffect(() => {
    const on = (e: Event) => {
      const aviso = (e as CustomEvent<AvisoTembo>).detail;
      if (aviso.tipo === 'nivel') reaccionar('celebrando', `¡Subiste al nivel ${aviso.nivel}! Estoy bailando de la emoción 🕺`, 5000);
      else if (aviso.tipo === 'biblia') reaccionar('orgulloso', azar(['¡Qué bonito leer juntos! Gracias por hoy 📖', '¡Lectura lista! Tu corazón de elefante crece 💛']));
      else
        reaccionar(
          'feliz',
          azar([`¡Eso! +${aviso.xp} XP`, `¡Bien hecho${nombre ? `, ${nombre}` : ''}! +${aviso.xp} XP`, `¡Uno más! +${aviso.xp} XP 💪`, `¡Así se hace! +${aviso.xp} XP`]),
        );
    };
    window.addEventListener(EVENTO_TEMBO, on);
    return () => window.removeEventListener(EVENTO_TEMBO, on);
  }, [nombre]);

  // "Te extrañé" si llevaba 2 días o más sin entrar.
  useEffect(() => {
    if (!profile) return;
    const clave = `ecos-ultima-visita-${profile.id}`;
    try {
      const antes = localStorage.getItem(clave);
      localStorage.setItem(clave, hoy);
      if (antes && antes !== hoy) {
        const dias = Math.round((parseKey(hoy).getTime() - parseKey(antes).getTime()) / 86400000);
        if (dias >= 2) reaccionar('extranando', `¡Te extrañé${nombre ? `, ${nombre}` : ''}! Qué bueno verte de nuevo 🥺`, 6000);
      }
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
    // Solo al abrir la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Ánimo de fondo según cómo va el día.
  const hora = new Date().getHours();
  const faltan = deHoy.length - completos;
  // Solo los hábitos que la persona eligió para su racha deciden si la racha está en riesgo.
  const hechoHoy = (h: Habit) => logs.some((l) => l.habitId === h.id && l.fecha === hoy);
  const deRacha = deHoy.filter((h) => h.cuentaRacha);
  const rachaFaltan = deRacha.filter((h) => !hechoHoy(h));
  const quiereBiblia = !!profile?.planBiblico && !!profile.areas.includes('espiritualidad');
  let leyoBiblia = deHoy.some((h) => PATRON_BIBLIA.test(h.nombre) && logs.some((l) => l.habitId === h.id && l.fecha === hoy));
  try {
    const r = profile ? JSON.parse(localStorage.getItem(`ecos-biblia-dia-${profile.id}`) ?? 'null') : null;
    if (r?.fecha === hoy) leyoBiblia = true;
  } catch {
    /* nada */
  }

  let base: { animo: Animo; texto: string };
  if (deHoy.length === 0) {
    base = { animo: 'durmiendo', texto: 'Hoy es día de descanso. Yo también aprovecho… zzz 😴' };
  } else if (faltan === 0) {
    base = { animo: 'orgulloso', texto: `¡Día completo${nombre ? `, ${nombre}` : ''}! Estoy orgulloso de ti 🔥` };
  } else if (salvadoAyer && completos === 0) {
    base = { animo: 'orgulloso', texto: `🛡️ Ayer usé un escudo y salvé tu racha de ${plural(racha, 'día', 'días')}. ¡Hoy no fallemos!` };
  } else if (quiereBiblia && !leyoBiblia) {
    base = { animo: 'triste', texto: 'Aún no hemos leído la Biblia hoy… ¿leemos juntos? 📖' };
  } else if (hora >= 20 && racha > 0 && rachaFaltan.length > 0) {
    base = {
      animo: 'preocupado',
      texto: `¡No pierdas tu racha de ${plural(racha, 'día', 'días')}! Para tu racha te ${rachaFaltan.length === 1 ? 'falta' : 'faltan'}: ${rachaFaltan.map((h) => h.nombre).join(', ')}.`,
    };
  } else if (hora >= 18 && deRacha.length > 0 && rachaFaltan.length === 0) {
    base = {
      animo: 'orgulloso',
      texto: `¡Racha de hoy asegurada! 🔥 ${racha > 0 ? `${plural(racha, 'día', 'días')} seguidos. ` : ''}Si quieres, te ${faltan === 1 ? 'falta 1 hábito más' : `faltan ${faltan} hábitos más`}.`,
    };
  } else if (completos === 0) {
    base = {
      animo: 'animado',
      texto: hora < 12 ? `¡Buenos días${nombre ? `, ${nombre}` : ''}! Hoy tienes ${plural(faltan, 'hábito', 'hábitos')}. ¿Empezamos?` : `Hoy tienes ${plural(faltan, 'hábito', 'hábitos')}. ¡Vamos por el primero!`,
    };
  } else {
    base = { animo: 'animado', texto: `¡Vas muy bien! ${faltan === 1 ? 'Solo te falta 1 hábito' : `Te faltan ${faltan} hábitos`} 💪` };
  }

  const actual = reaccion ?? base;

  function tocar() {
    setToque((n) => n + 1);
    if (actual.animo === 'durmiendo') reaccionar('animado', '¡Ay! Me despertaste 😅 Igual descansa, mañana seguimos.');
    else if (actual.animo === 'triste') reaccionar('triste', 'Solo son unos minutos de lectura… yo te espero 🥺');
    else reaccionar('feliz', azar(['¡Jiji, cosquillas! 😆', 'Estoy aquí contigo 💛', 'Un corazón de elefante se construye día a día.', '¡Tú puedes!']));
  }

  return (
    <section className={`tembo tembo-${actual.animo}`} aria-live="polite">
      <button type="button" className="tembo-avatar" onClick={tocar} aria-label="Tocar a Tembo" key={`${toque}-${vez}`}>
        <img className="tembo-cuerpo" src={imagen(actual.animo)} alt="" width={96} height={96} draggable={false} />
      </button>
      <div className="tembo-globo">
        <strong>Tembo</strong>
        <p>{actual.texto}</p>
      </div>
    </section>
  );
}
