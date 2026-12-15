import { useEffect, useState } from 'react';
import { useAppData } from '../../lib/AppData';
import { avisarTembo } from '../tembo/eventos';
import { useGame } from './useGame';
import { celebrar as sonarCelebracion } from './sonidos';
import { lifeRaiz } from '../../lib/ruta';

// Pequeñas celebraciones visuales: el "+XP" que sube al marcar un hábito y la pantalla de
// "¡Subiste de nivel!" con confeti. Estilos en src/styles/premium.css.

// Última posición tocada, para que el "+XP" salga justo donde la persona tocó.
let ultimoToque = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
window.addEventListener(
  'pointerdown',
  (e) => {
    ultimoToque = { x: e.clientX, y: e.clientY };
  },
  { passive: true, capture: true },
);

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Muestra "+N XP" flotando desde el último punto tocado. */
export function flotarXp(xp: number) {
  avisarTembo({ tipo: 'xp', xp });
  if (sinMovimiento()) return;
  const el = document.createElement('div');
  el.className = 'ecos-xp-float';
  el.textContent = `+${xp} XP`;
  el.style.left = `${ultimoToque.x}px`;
  el.style.top = `${ultimoToque.y - 18}px`;
  el.setAttribute('aria-hidden', 'true');
  lifeRaiz().appendChild(el);
  window.setTimeout(() => el.remove(), 1200);
}

/** Colores del confeti: los del acento que eligió la persona, más blanco. */
function colores(): string[] {
  const css = getComputedStyle(lifeRaiz());
  const v = (n: string) => css.getPropertyValue(n).trim();
  return [v('--acc-hi'), v('--acc'), v('--acc-lo'), '#FFFFFF', v('--acc-2')].map((c) => c || '#F0B800');
}

function lanzarConfeti() {
  if (sinMovimiento()) return;
  const COLORES = colores();
  for (let i = 0; i < 70; i++) {
    const c = document.createElement('i');
    c.className = 'ecos-confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = COLORES[i % COLORES.length];
    c.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    c.style.animationDelay = `${Math.random() * 0.4}s`;
    c.style.transform = `rotate(${Math.random() * 360}deg)`;
    lifeRaiz().appendChild(c);
    window.setTimeout(() => c.remove(), 4000);
  }
}

/**
 * Vigila el nivel y celebra cuando sube. El último nivel celebrado se recuerda por usuario en
 * este navegador, así no se repite al recargar ni al desmarcar y volver a marcar un hábito.
 */
export function LevelUpWatcher() {
  const { profile } = useAppData();
  const { nivel } = useGame();
  const [celebrar, setCelebrar] = useState<{ nivel: number; rango: string } | null>(null);
  const clave = profile ? `ecos-nivel-visto-${profile.id}` : null;

  useEffect(() => {
    if (!clave) return;
    let visto: number | null = null;
    try {
      const v = localStorage.getItem(clave);
      visto = v ? Number(v) : null;
    } catch {
      return; // sin almacenamiento no hay forma de saber si ya se celebró
    }
    const guardar = () => {
      try {
        localStorage.setItem(clave, String(nivel.nivel));
      } catch {
        /* nada */
      }
    };
    if (visto === null) {
      guardar(); // primera vez en este navegador: no celebrar el nivel que ya tenía
      return;
    }
    if (nivel.nivel > visto) {
      guardar();
      setCelebrar({ nivel: nivel.nivel, rango: nivel.rango });
      lanzarConfeti();
      sonarCelebracion('nivel');
      avisarTembo({ tipo: 'nivel', nivel: nivel.nivel });
    }
  }, [clave, nivel.nivel, nivel.rango]);

  useEffect(() => {
    if (!celebrar) return;
    const t = window.setTimeout(() => setCelebrar(null), 4500);
    return () => window.clearTimeout(t);
  }, [celebrar]);

  if (!celebrar) return null;
  return (
    <div className="ecos-levelup" role="dialog" aria-live="polite" aria-label="Subiste de nivel" onClick={() => setCelebrar(null)}>
      <div className="ecos-levelup-card">
        <span className="ecos-levelup-kicker">¡Subiste de nivel!</span>
        <span className="ecos-levelup-num">{celebrar.nivel}</span>
        <span className="ecos-levelup-rank">{celebrar.rango}</span>
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => setCelebrar(null)}>
          Seguir
        </button>
      </div>
    </div>
  );
}
