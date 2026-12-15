import { useState } from 'react';
import { Button, Card, Field, Progress, areaColor } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { useAppData } from '../lib/AppData';
import { LOGROS } from '../lib/game';
import type { PlanLectura, Profile, Tema } from '../lib/types';
import { PlanLecturaSelector } from '../features/biblia/PlanLecturaSelector';
import { infoPlan } from '../features/biblia/planes';
import { useGame } from '../features/core/useGame';
import { useSession } from '../features/core/session';
import { ACENTOS, useTheme } from '../features/core/theme';
import { AreasSheet } from '../features/core/AreasSheet';
import { Switch } from '../features/core/Switch';
import { InstalarApp } from '../features/core/InstalarApp';
import { Recordatorios } from '../features/recordatorios/Recordatorios';
import { crearEstudioStore } from '../features/estudio/estudioStore';
import { celebrar, puedeVibrar, setSonidos, setVibracion, sonidosActivos, vibracionActiva } from '../features/core/sonidos';

const TEMAS: { id: Tema; nombre: string }[] = [
  { id: 'oscuro', nombre: 'Oscuro' },
  { id: 'claro', nombre: 'Claro' },
  { id: 'sistema', nombre: 'Como mi celular' },
];

function fechaCorta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function Perfil() {
  const data = useAppData();
  const { profile, user, achievements, store, refresh } = data;
  const stats = useGame();
  const session = useSession();
  const { setPref, acento, setAcento } = useTheme();

  const [editNombre, setEditNombre] = useState(false);
  const [nombre, setNombre] = useState(profile?.nombre ?? '');
  const [ocupacion, setOcupacion] = useState(profile?.ocupacion ?? '');
  const [areasAbierto, setAreasAbierto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sonidos, setSonidosUI] = useState(sonidosActivos);
  const [cambiandoPlan, setCambiandoPlan] = useState(false);
  const [planSel, setPlanSel] = useState<{ plan: PlanLectura; inicio: number | null }>(() => ({
    plan: profile?.planLectura ?? 'variado',
    inicio: profile?.planInicio ?? null,
  }));
  const [vibra, setVibraUI] = useState(vibracionActiva);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  // Eliminar cuenta va en 3 pasos: 0 = cerrado, 1 = explicación, 2 = escribir ELIMINAR.
  const [pasoBorrar, setPasoBorrar] = useState<0 | 1 | 2>(0);
  const [textoBorrar, setTextoBorrar] = useState('');
  const [borrando, setBorrando] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  if (!profile) return null;

  async function guardarPerfil(cambio: Partial<Profile>) {
    if (!profile) return;
    setBusy(true);
    setErr(null);
    try {
      await store.saveProfile({ ...profile, ...cambio });
      await refresh();
    } catch {
      setErr('No se pudo guardar el cambio. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function cambiarTema(t: Tema) {
    setPref(t);
    await guardarPerfil({ tema: t });
  }

  async function guardarNombre() {
    const n = nombre.trim();
    if (!n) return;
    await guardarPerfil({ nombre: n, ocupacion: ocupacion.trim() });
    setEditNombre(false);
  }

  async function salir() {
    setSaliendo(true);
    try {
      await session.signOut();
    } catch {
      setErr('No se pudo cerrar la sesión. Intenta de nuevo.');
      setSaliendo(false);
    }
  }

  async function eliminarCuenta() {
    setBorrando(true);
    setErr(null);
    try {
      // Primero las fotos de "Mi estudio personal" (la base de datos borra el resto sola).
      if (profile) await crearEstudioStore(profile.id).borrarTodo().catch(() => {});
      await session.deleteAccount();
    } catch {
      setErr('No pudimos eliminar tu cuenta. Revisa tu conexión e intenta de nuevo.');
      setBorrando(false);
    }
  }

  const desbloqueados = new Map(achievements.map((a) => [a.logroId, a.desbloqueadoEn]));
  const visibles = LOGROS.filter((l) => desbloqueados.has(l.id) || !l.visible || l.visible(data));
  const { nivel, rango, xpEnNivel, xpParaNivel } = stats.nivel;

  return (
    <main className="ui-screen">
      <header className="perfil-head">
        <h1>{profile.nombre}</h1>
        <p className="ui-muted">{user.email}</p>
      </header>

      <Card className="hoy-level">
        <div className="hoy-level-row">
          <div>
            <div className="hoy-rank">{rango}</div>
            <div className="hoy-level-num">Nivel {nivel}</div>
          </div>
        </div>
        <Progress value={xpEnNivel} max={xpParaNivel} label="XP para el siguiente nivel" />
      </Card>

      <div className="perfil-stats">
        <Stat valor={stats.racha.actual} label="Racha actual" />
        <Stat valor={stats.racha.mejor} label="Mejor racha" />
        <Stat valor={stats.habitosCompletados} label="Hábitos cumplidos" />
        <Stat valor={stats.xp.total} label="XP total" />
      </div>

      <Card title={`Logros · ${desbloqueados.size} de ${visibles.length}`}>
        <ul className="perfil-logros">
          {visibles.map((l) => {
            const fecha = desbloqueados.get(l.id);
            return (
              <li key={l.id} className={`perfil-logro${fecha ? ' is-on' : ''}`}>
                <span className="perfil-logro-icon" aria-hidden="true">{l.icono}</span>
                <strong>{l.nombre}</strong>
                <span className="perfil-logro-desc">{fecha ? `Desbloqueado el ${fechaCorta(fecha)}` : l.descripcion}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      <InstalarApp />

      <Recordatorios />

      <Card title="Ajustes">
        <div className="ui-field">
          <span className="core-field-label">Color de la app</span>
          <div className="acentos" role="radiogroup" aria-label="Color de la app">
            {ACENTOS.map((a) => (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={acento === a.id}
                className="acento"
                onClick={() => setAcento(a.id)}
              >
                <span className="acento-dot" style={{ background: a.color }} aria-hidden="true" />
                {a.nombre}
              </button>
            ))}
          </div>
        </div>
        <div className="ui-field">
          <span className="core-field-label">Tema</span>
          <div className="core-segment" role="radiogroup" aria-label="Tema">
            {TEMAS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={profile.tema === t.id}
                onClick={() => cambiarTema(t.id)}
                disabled={busy}
              >
                {t.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="perfil-setting">
          {editNombre ? (
            <>
              <Field label="Tu nombre">
                {(id) => (
                  <input id={id} className="ui-input" value={nombre} maxLength={60} onChange={(e) => setNombre(e.target.value)} />
                )}
              </Field>
              <Field label="¿A qué te dedicas?">
                {(id) => (
                  <input
                    id={id}
                    className="ui-input"
                    value={ocupacion}
                    maxLength={80}
                    placeholder="Ej. Coach · Emprendedor · Mamá"
                    onChange={(e) => setOcupacion(e.target.value)}
                  />
                )}
              </Field>
              <div className="core-confirm-actions">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setNombre(profile.nombre);
                    setOcupacion(profile.ocupacion ?? '');
                    setEditNombre(false);
                  }}
                >
                  Cancelar
                </Button>
                <Button onClick={guardarNombre} disabled={busy || !nombre.trim()}>
                  Guardar
                </Button>
              </div>
            </>
          ) : (
            <div className="perfil-setting-row">
              <span>
                <span className="core-field-label">Nombre</span>
                <span>{profile.nombre}</span>
                <span className="ui-muted">{profile.ocupacion || 'Aún no dices a qué te dedicas'}</span>
              </span>
              <Button variant="ghost" onClick={() => setEditNombre(true)}>
                Editar
              </Button>
            </div>
          )}
        </div>

        <div className="perfil-setting">
          <div className="perfil-setting-row">
            <span>
              <span className="core-field-label">Áreas activas</span>
              <span className="perfil-areas">
                {profile.areas.map((a) => (
                  <span key={a} className="ui-chip">
                    <span className="ui-dot" style={{ background: areaColor(a) }} />
                    {AREA_BY_ID[a].nombre}
                  </span>
                ))}
              </span>
            </span>
          </div>
          <Button variant="ghost" onClick={() => setAreasAbierto(true)}>
            Activar o desactivar áreas
          </Button>
          <p className="ui-muted">Si apagas un área, sus hábitos y su historial se guardan; vuelven si la activas de nuevo.</p>
        </div>

        <div className="perfil-setting">
          <Switch
            checked={sonidos}
            onChange={(v) => {
              setSonidos(v);
              setSonidosUI(v);
              if (v) celebrar('racha');
            }}
            label="🔊 Sonidos"
            hint="Al marcar un hábito, completar tu racha o subir de nivel. En iPhone no suenan si el celular está en silencio."
          />
          {puedeVibrar() && (
            <Switch
              checked={vibra}
              onChange={(v) => {
                setVibracion(v);
                setVibraUI(v);
                if (v) navigator.vibrate?.([40, 60, 40, 60, 140]);
              }}
              label="📳 Vibración"
              hint="Vibra al marcar un hábito y al completar tu racha."
            />
          )}
        </div>

        <div className="perfil-setting">
          <Switch
            checked={profile.planBiblico}
            disabled={busy}
            onChange={(v) =>
              guardarPerfil({
                planBiblico: v,
                areas: v && !profile.areas.includes('espiritualidad') ? [...profile.areas, 'espiritualidad'] : profile.areas,
              })
            }
            label="📖 Plan de lectura bíblica"
            hint={
              profile.planBiblico
                ? `${infoPlan(profile.planLectura ?? 'variado').nombre}. Lo ves en Hoy y en Áreas › Espiritualidad.`
                : 'Una lectura cada día, con el plan que elijas.'
            }
          />
          {profile.planBiblico && !cambiandoPlan && (
            <Button variant="ghost" block onClick={() => setCambiandoPlan(true)}>
              Cambiar mi plan de lectura
            </Button>
          )}
          {profile.planBiblico && cambiandoPlan && (
            <>
              <PlanLecturaSelector
                plan={planSel.plan}
                inicio={planSel.inicio}
                onChange={(plan, inicio) => setPlanSel({ plan, inicio })}
              />
              <p className="ui-muted">Lo que ya leíste queda marcado en cualquier plan.</p>
              <Button
                block
                disabled={busy}
                onClick={async () => {
                  await guardarPerfil({ planLectura: planSel.plan, planInicio: planSel.inicio });
                  setCambiandoPlan(false);
                }}
              >
                Guardar plan
              </Button>
              <Button variant="ghost" block onClick={() => setCambiandoPlan(false)}>
                Cancelar
              </Button>
            </>
          )}
        </div>

        {err && (
          <p className="core-error" role="alert">
            {err}
          </p>
        )}
      </Card>

      {/* Cerrar sesión y borrar la cuenta viven en «Mi cuenta» del club. */}

      <section className="zona-peligro" aria-label="Eliminar cuenta">
        {pasoBorrar === 0 && (
          <button type="button" className="zona-peligro-link" onClick={() => setPasoBorrar(1)} disabled={borrando || saliendo}>
            Eliminar mi cuenta para siempre
          </button>
        )}
        {pasoBorrar === 1 && (
          <div className="core-confirm" role="alert">
            <p>
              <strong>Paso 1 de 2 · ¿Seguro que quieres eliminar tu cuenta?</strong>
            </p>
            <p>
              Se borran <strong>para siempre</strong> tu perfil, hábitos, racha, historial, metas, diario, finanzas, lecturas y
              logros. No se puede deshacer.
            </p>
            <p className="ui-muted">Si solo quieres salir de la app, usa “Cerrar sesión”: así no pierdes nada.</p>
            <div className="core-confirm-actions">
              <Button onClick={() => setPasoBorrar(0)}>No, conservar mi cuenta</Button>
              <Button variant="ghost" onClick={() => setPasoBorrar(2)}>
                Continuar
              </Button>
            </div>
          </div>
        )}
        {pasoBorrar === 2 && (
          <div className="core-confirm" role="alert">
            <p>
              <strong>Paso 2 de 2 · Confirma escribiendo ELIMINAR</strong>
            </p>
            <Field label="Escribe ELIMINAR en mayúsculas">
              {(id) => (
                <input
                  id={id}
                  className="ui-input"
                  value={textoBorrar}
                  autoComplete="off"
                  autoCapitalize="characters"
                  onChange={(e) => setTextoBorrar(e.target.value)}
                />
              )}
            </Field>
            <div className="core-confirm-actions">
              <Button
                variant="ghost"
                onClick={() => {
                  setPasoBorrar(0);
                  setTextoBorrar('');
                }}
                disabled={borrando}
              >
                Cancelar
              </Button>
              <Button variant="danger" onClick={eliminarCuenta} disabled={borrando || textoBorrar.trim() !== 'ELIMINAR'}>
                {borrando ? 'Eliminando…' : 'Eliminar para siempre'}
              </Button>
            </div>
          </div>
        )}
      </section>

      {areasAbierto && <AreasSheet onClose={() => setAreasAbierto(false)} />}
    </main>
  );
}

function Stat({ valor, label }: { valor: number; label: string }) {
  return (
    <div className="perfil-stat">
      <strong>{valor.toLocaleString('es')}</strong>
      <span>{label}</span>
    </div>
  );
}
