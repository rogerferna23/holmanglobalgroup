import { useState } from 'react';
import { Card } from '../../components/ui';
import { useAppData } from '../../lib/AppData';
import { addDays, todayKey, weekdayOf } from '../../lib/dates';
import type { RachaInfo } from '../../lib/game';
import { habitStartKey } from '../../lib/game/streak';

/**
 * 📊 Resumen semanal de Tembo. Sale el domingo (la semana que termina) y el lunes (la que acaba de pasar).
 * Se puede cerrar; vuelve la semana siguiente.
 */
export function ResumenSemanal({ racha }: { racha: RachaInfo }) {
  const { profile, habits, logs } = useAppData();
  const hoy = todayKey();
  const wd = weekdayOf(hoy);
  // Domingo: esta semana (lunes a hoy). Lunes: la semana pasada completa.
  const esDomingo = wd === 0;
  const esLunes = wd === 1;
  const lunes = esDomingo ? addDays(hoy, -6) : addDays(hoy, -7);
  const domingo = addDays(lunes, 6);
  const clave = profile ? `ecos-resumen-${profile.id}-${lunes}` : '';
  const [cerrado, setCerrado] = useState(() => {
    try {
      return !!clave && localStorage.getItem(clave) === '1';
    } catch {
      return false;
    }
  });

  if (!profile || (!esDomingo && !esLunes) || cerrado) return null;

  const activas = new Set(profile.areas);
  const vigentes = habits.filter((h) => !h.archivado && activas.has(h.areaId));
  const dias: string[] = [];
  for (let k = lunes; k <= domingo && k <= hoy; k = addDays(k, 1)) dias.push(k);
  const hechos = new Set(logs.map((l) => `${l.habitId}|${l.fecha}`));

  let programados = 0;
  let cumplidos = 0;
  let xp = 0;
  const porHabito = new Map<string, { nombre: string; hechos: number; fallos: number }>();
  for (const k of dias) {
    const d = weekdayOf(k);
    for (const h of vigentes) {
      if (!h.dias.includes(d) || habitStartKey(h) > k) continue;
      programados += 1;
      const ok = hechos.has(`${h.id}|${k}`);
      const r = porHabito.get(h.id) ?? { nombre: h.nombre, hechos: 0, fallos: 0 };
      if (ok) {
        cumplidos += 1;
        xp += h.xp;
        r.hechos += 1;
      } else if (k !== hoy) r.fallos += 1;
      porHabito.set(h.id, r);
    }
  }
  if (programados === 0) return null;

  const lista = [...porHabito.values()];
  const mejor = [...lista].sort((a, b) => b.hechos - a.hechos)[0];
  const flojo = [...lista].filter((r) => r.fallos > 0 && r !== mejor).sort((a, b) => b.fallos - a.fallos)[0];
  const pct = Math.round((cumplidos / programados) * 100);
  const nombre = profile.nombre?.split(' ')[0] || '';
  const mensaje =
    pct >= 90
      ? `¡Semana espectacular${nombre ? `, ${nombre}` : ''}! Estoy muy orgulloso de ti 🐘💛`
      : pct >= 70
        ? '¡Muy buena semana! Vas por gran camino 💪'
        : pct >= 40
          ? 'Buena base. La próxima semana vamos por un poquito más 🌱'
          : 'Esta semana costó, y está bien. Empecemos de nuevo juntos 🤝';

  function cerrar() {
    setCerrado(true);
    try {
      localStorage.setItem(clave, '1');
    } catch {
      /* nada */
    }
  }

  return (
    <Card className="resumen">
      <div className="resumen-top">
        <img src="/tembo/orgulloso.webp?v=2" alt="" width={56} height={56} />
        <div>
          <span className="resumen-kicker">{esDomingo ? 'Tu semana' : 'Tu semana pasada'}</span>
          <p className="resumen-msg">{mensaje}</p>
        </div>
        <button type="button" className="resumen-cerrar" onClick={cerrar} aria-label="Cerrar resumen">
          ✕
        </button>
      </div>
      <div className="resumen-grid">
        <div>
          <b>{pct}%</b>
          <span>
            {cumplidos} de {programados} hábitos
          </span>
        </div>
        <div>
          <b>+{xp.toLocaleString('es')}</b>
          <span>XP ganada</span>
        </div>
        <div>
          <b>🔥 {racha.actual}</b>
          <span>días de racha</span>
        </div>
        <div>
          <b>🛡️ {racha.escudos}</b>
          <span>{racha.escudos === 1 ? 'escudo' : 'escudos'}</span>
        </div>
      </div>
      {mejor && mejor.hechos > 0 && (
        <p className="resumen-linea">
          ⭐ Tu mejor hábito: <b>{mejor.nombre}</b> ({mejor.hechos} {mejor.hechos === 1 ? 'vez' : 'veces'})
        </p>
      )}
      {flojo && (
        <p className="resumen-linea">
          🎯 Para reforzar: <b>{flojo.nombre}</b> (faltó {flojo.fallos} {flojo.fallos === 1 ? 'vez' : 'veces'})
        </p>
      )}
    </Card>
  );
}
