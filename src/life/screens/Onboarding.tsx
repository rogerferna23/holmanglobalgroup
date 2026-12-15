import { useMemo, useState } from 'react';
import { PlanLecturaSelector } from '../features/biblia/PlanLecturaSelector';
import { Button, Field, Progress, areaColor } from '../components/ui';
import { LogoIcon } from '../components/Logo';
import { AREA_BY_ID } from '../data/areas';
import { useAppData } from '../lib/AppData';
import { newId, nowIso } from '../lib/dates';
import type { AreaId, Habit, Momento, PlanLectura, Tema, Weekday } from '../lib/types';
import { AreaPicker } from '../features/core/AreaPicker';
import { DayPicker, daysLabel } from '../features/core/days';
import { Switch } from '../features/core/Switch';
import { useTheme } from '../features/core/theme';
import { MOMENTOS } from '../data/momentos';
import { clearPendingName, readPendingName } from '../features/core/pendingName';

interface Borrador {
  key: string;
  nombre: string;
  xp: number;
  dias: Weekday[];
  cuentaRacha: boolean;
  momento: Momento;
  elegido: boolean;
  propio: boolean;
}

type Paso = { tipo: 'nombre' } | { tipo: 'areas' } | { tipo: 'habitos'; areaId: AreaId } | { tipo: 'biblia' } | { tipo: 'tema' };

const TODOS: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

function sugeridos(areaId: AreaId): Borrador[] {
  return AREA_BY_ID[areaId].sugerencias.map((s, i) => ({
    key: `${areaId}-${i}`,
    nombre: s.nombre,
    xp: s.xp,
    dias: [...s.dias],
    cuentaRacha: s.cuentaRacha,
    momento: s.momento,
    elegido: i === 0,
    propio: false,
  }));
}

const TEMAS: { id: Tema; nombre: string; desc: string }[] = [
  { id: 'oscuro', nombre: 'Oscuro', desc: 'Fondo oscuro con dorado. Ideal de noche.' },
  { id: 'claro', nombre: 'Claro', desc: 'Fondo claro, más fácil de leer al sol.' },
  { id: 'sistema', nombre: 'Como mi celular', desc: 'Cambia solo según el modo de tu teléfono.' },
];

export default function Onboarding() {
  const { profile, user, habits, store, refresh } = useAppData();
  const { setPref, aplicado } = useTheme();

  const [i, setI] = useState(0);
  const [nombre, setNombre] = useState(() => profile?.nombre || readPendingName());
  const [areas, setAreas] = useState<AreaId[]>(profile?.areas ?? []);
  const [borradores, setBorradores] = useState<Partial<Record<AreaId, Borrador[]>>>(() =>
    Object.fromEntries((profile?.areas ?? []).map((a) => [a, sugeridos(a)])),
  );
  const [planBiblico, setPlanBiblico] = useState<boolean>(profile?.planBiblico ?? false);
  const [planLectura, setPlanLectura] = useState<PlanLectura>(profile?.planLectura ?? 'anual');
  const [planInicio, setPlanInicio] = useState<number | null>(profile?.planInicio ?? null);
  const [tema, setTema] = useState<Tema>(profile?.tema ?? 'sistema');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hábito propio en edición
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoDias, setNuevoDias] = useState<Weekday[]>(TODOS);

  const pasos = useMemo<Paso[]>(() => {
    const p: Paso[] = [{ tipo: 'nombre' }, { tipo: 'areas' }];
    for (const a of areas) p.push({ tipo: 'habitos', areaId: a });
    if (areas.includes('espiritualidad')) p.push({ tipo: 'biblia' });
    p.push({ tipo: 'tema' });
    return p;
  }, [areas]);

  const paso = pasos[Math.min(i, pasos.length - 1)];
  const esUltimo = i >= pasos.length - 1;

  function elegirAreas(next: AreaId[]) {
    setAreas(next);
    setBorradores((prev) => {
      const copia = { ...prev };
      for (const a of next) if (!copia[a]) copia[a] = sugeridos(a);
      return copia;
    });
  }

  function editarBorrador(areaId: AreaId, key: string, cambio: Partial<Borrador>) {
    setBorradores((prev) => ({
      ...prev,
      [areaId]: (prev[areaId] ?? []).map((b) => (b.key === key ? { ...b, ...cambio } : b)),
    }));
  }

  function agregarPropio(areaId: AreaId) {
    const n = nuevoNombre.trim();
    if (!n || nuevoDias.length === 0) return;
    setBorradores((prev) => ({
      ...prev,
      [areaId]: [
        ...(prev[areaId] ?? []),
        { key: newId(), nombre: n, xp: 20, dias: nuevoDias, cuentaRacha: false, momento: 'cualquiera', elegido: true, propio: true },
      ],
    }));
    setNuevoNombre('');
    setNuevoDias(TODOS);
  }

  function quitarPropio(areaId: AreaId, key: string) {
    setBorradores((prev) => ({ ...prev, [areaId]: (prev[areaId] ?? []).filter((b) => b.key !== key) }));
  }

  const puedeSeguir = paso.tipo === 'nombre' ? nombre.trim().length > 0 : paso.tipo === 'areas' ? areas.length > 0 : true;

  function siguiente() {
    if (!puedeSeguir || guardando) return;
    setError(null);
    setNuevoNombre('');
    setNuevoDias(TODOS);
    if (esUltimo) {
      void terminar();
      return;
    }
    setI(i + 1);
    window.scrollTo({ top: 0 });
  }

  function atras() {
    setError(null);
    setI(Math.max(0, i - 1));
    window.scrollTo({ top: 0 });
  }

  async function terminar() {
    setGuardando(true);
    setError(null);
    try {
      let orden = habits.reduce((m, h) => Math.max(m, h.orden), -1) + 1;
      const creadoEn = nowIso();
      const nuevos: Habit[] = [];
      for (const a of areas) {
        for (const b of borradores[a] ?? []) {
          if (!b.elegido || !b.nombre.trim() || b.dias.length === 0) continue;
          nuevos.push({
            id: newId(),
            areaId: a,
            nombre: b.nombre.trim(),
            xp: b.xp,
            dias: b.dias,
            cuentaRacha: b.cuentaRacha,
            momento: b.momento,
            archivado: false,
            orden: orden++,
            creadoEn,
          });
        }
      }
      for (const h of nuevos) await store.saveHabit(h);
      await store.saveProfile({
        id: user.id,
        nombre: nombre.trim(),
        tema,
        areas,
        planBiblico: areas.includes('espiritualidad') && planBiblico,
        planLectura,
        planInicio,
        onboardingCompleto: true,
        creadoEn: profile?.creadoEn ?? creadoEn,
      });
      clearPendingName();
      await refresh();
    } catch {
      setError('No pudimos guardar tu configuración. Revisa tu conexión y toca "Empezar" otra vez.');
      setGuardando(false);
    }
  }

  return (
    <main className="ui-screen onb">
      <div className="onb-top">
        <LogoIcon size={40} variant={aplicado} />
        <div className="onb-progress">
          {/* El total depende de las áreas elegidas: no se muestra hasta pasar ese paso. */}
          <span className="ui-muted">{i < 2 ? `Paso ${i + 1}` : `Paso ${i + 1} de ${pasos.length}`}</span>
          <Progress value={i + 1} max={i < 2 ? 6 : pasos.length} label="Avance de la bienvenida" />
        </div>
      </div>

      {paso.tipo === 'nombre' && (
        <section className="onb-step">
          <h1>Te damos la bienvenida a ECOS Life</h1>
          <p className="ui-muted">Vamos a preparar tu espacio en un par de minutos. ¿Cómo te llamas?</p>
          <Field label="Tu nombre">
            {(id) => (
              <input
                id={id}
                className="ui-input"
                autoComplete="given-name"
                value={nombre}
                maxLength={60}
                onChange={(e) => setNombre(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && siguiente()}
              />
            )}
          </Field>
        </section>
      )}

      {paso.tipo === 'areas' && (
        <section className="onb-step">
          <h1>¿Qué áreas de tu vida quieres trabajar?</h1>
          <p className="ui-muted">Elige al menos una. Puedes cambiarlas cuando quieras.</p>
          <AreaPicker value={areas} onChange={elegirAreas} />
        </section>
      )}

      {paso.tipo === 'habitos' && (
        <HabitosPaso
          areaId={paso.areaId}
          lista={borradores[paso.areaId] ?? []}
          onEdit={(key, c) => editarBorrador(paso.areaId, key, c)}
          onQuitar={(key) => quitarPropio(paso.areaId, key)}
          nuevoNombre={nuevoNombre}
          setNuevoNombre={setNuevoNombre}
          nuevoDias={nuevoDias}
          setNuevoDias={setNuevoDias}
          onAgregar={() => agregarPropio(paso.areaId)}
        />
      )}

      {paso.tipo === 'biblia' && (
        <section className="onb-step">
          <h1>¿Quieres leer la Biblia cada día?</h1>
          <p className="ui-muted">Elige un plan de lectura diaria. Lo verás en Hoy y en Espiritualidad, y te da XP por cada lectura.</p>
          <div className="core-options">
            <button type="button" className="core-option" aria-pressed={planBiblico} onClick={() => setPlanBiblico(true)}>
              <strong>Sí, quiero un plan</strong>
              <span>Te hacemos dos preguntas para armarlo.</span>
            </button>
            <button type="button" className="core-option" aria-pressed={!planBiblico} onClick={() => setPlanBiblico(false)}>
              <strong>Ahora no</strong>
              <span>Lo puedo activar después en Perfil.</span>
            </button>
          </div>
          {planBiblico && (
            <PlanLecturaSelector
              plan={planLectura}
              inicio={planInicio}
              onChange={(p, i) => {
                setPlanLectura(p);
                setPlanInicio(i);
              }}
            />
          )}
        </section>
      )}

      {paso.tipo === 'tema' && (
        <section className="onb-step">
          <h1>¿Cómo quieres ver la app?</h1>
          <p className="ui-muted">Lo puedes cambiar cuando quieras en Perfil.</p>
          <div className="core-options">
            {TEMAS.map((t) => (
              <button
                key={t.id}
                type="button"
                className="core-option"
                aria-pressed={tema === t.id}
                onClick={() => {
                  setTema(t.id);
                  setPref(t.id);
                }}
              >
                <strong>{t.nombre}</strong>
                <span>{t.desc}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {error && (
        <p className="core-error" role="alert">
          {error}
        </p>
      )}

      <div className="onb-actions">
        {i > 0 && (
          <Button variant="ghost" onClick={atras} disabled={guardando}>
            Atrás
          </Button>
        )}
        <Button onClick={siguiente} disabled={!puedeSeguir || guardando} className="onb-next">
          {esUltimo ? (guardando ? 'Guardando…' : 'Empezar') : 'Siguiente'}
        </Button>
      </div>
    </main>
  );
}

function HabitosPaso({
  areaId,
  lista,
  onEdit,
  onQuitar,
  nuevoNombre,
  setNuevoNombre,
  nuevoDias,
  setNuevoDias,
  onAgregar,
}: {
  areaId: AreaId;
  lista: Borrador[];
  onEdit: (key: string, c: Partial<Borrador>) => void;
  onQuitar: (key: string) => void;
  nuevoNombre: string;
  setNuevoNombre: (v: string) => void;
  nuevoDias: Weekday[];
  setNuevoDias: (v: Weekday[]) => void;
  onAgregar: () => void;
}) {
  const area = AREA_BY_ID[areaId];
  const color = areaColor(areaId);
  const [editando, setEditando] = useState<string | null>(null);
  return (
    <section className="onb-step">
      <span className="core-area-tag">
        <span className="ui-dot" style={{ background: color }} />
        {area.nombre}
      </span>
      <h1>Elige tus hábitos</h1>
      <p className="ui-muted">
        Activa los que quieras hacer. Después elige cuáles cuentan para tu racha 🔥: esos son los que debes cumplir cada día
        que toquen para no perderla. Pueden ser uno solo, como ejercicio, o varios.
      </p>

      <div className="onb-habits">
        {lista.map((b) => (
          <div key={b.key} className={`onb-habit${b.elegido ? ' is-on' : ''}`}>
            <Switch
              checked={b.elegido}
              onChange={(v) => onEdit(b.key, { elegido: v })}
              label={b.nombre}
              hint={`${daysLabel(b.dias)} · +${b.xp} XP`}
            />
            {b.elegido && (
              <div className="onb-habit-extra">
                <Switch checked={b.cuentaRacha} onChange={(v) => onEdit(b.key, { cuentaRacha: v })} label="🔥 Cuenta para mi racha" />
                {editando === b.key ? (
                  <div className="onb-edit">
                    <Field label="Nombre">
                      {(id) => (
                        <input
                          id={id}
                          className="ui-input"
                          value={b.nombre}
                          maxLength={80}
                          onChange={(e) => onEdit(b.key, { nombre: e.target.value })}
                        />
                      )}
                    </Field>
                    <div className="ui-field">
                      <span className="core-field-label">Días en que toca</span>
                      <DayPicker value={b.dias} onChange={(d) => onEdit(b.key, { dias: d })} />
                      {b.dias.length === 0 && <p className="core-error">Elige al menos un día.</p>}
                    </div>
                    <div className="ui-field">
                      <span className="core-field-label">¿En qué momento del día?</span>
                      <div className="core-momentos" role="radiogroup" aria-label="Momento del día">
                        {MOMENTOS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            role="radio"
                            aria-checked={b.momento === m.id}
                            className="core-momento"
                            onClick={() => onEdit(b.key, { momento: m.id })}
                          >
                            <span aria-hidden="true">{m.icono}</span>
                            {m.id === 'cualquiera' ? 'Cualquiera' : m.nombre}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Field label="XP por cada vez que lo cumples">
                      {(id) => (
                        <input
                          id={id}
                          className="ui-input"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={500}
                          value={b.xp}
                          onChange={(e) => onEdit(b.key, { xp: Math.max(1, Math.min(500, Math.round(Number(e.target.value) || 1))) })}
                        />
                      )}
                    </Field>
                    <Button
                      variant="ghost"
                      onClick={() => {
                        if (!b.nombre.trim() || b.dias.length === 0) return;
                        setEditando(null);
                      }}
                      disabled={!b.nombre.trim() || b.dias.length === 0}
                    >
                      Listo
                    </Button>
                  </div>
                ) : (
                  <button type="button" className="core-link-btn" onClick={() => setEditando(b.key)}>
                    Editar este hábito
                  </button>
                )}
                {b.propio && (
                  <button type="button" className="core-link-btn" onClick={() => onQuitar(b.key)}>
                    Quitar este hábito
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="onb-add">
        <Field label="Agregar un hábito propio">
          {(id) => (
            <input
              id={id}
              className="ui-input"
              placeholder="Ej. Meditar 10 minutos"
              value={nuevoNombre}
              maxLength={80}
              onChange={(e) => setNuevoNombre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAgregar();
                }
              }}
            />
          )}
        </Field>
        <DayPicker value={nuevoDias} onChange={setNuevoDias} />
        <Button variant="ghost" onClick={onAgregar} disabled={!nuevoNombre.trim() || nuevoDias.length === 0}>
          Agregar hábito
        </Button>
      </div>
    </section>
  );
}
