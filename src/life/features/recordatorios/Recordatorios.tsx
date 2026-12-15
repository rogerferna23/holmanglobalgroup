import { useEffect, useState } from 'react';
import { Button, Card } from '../../components/ui';
import { usaSupabase } from '../../lib/backend';

/** Se enciende cuando la función life-recordatorios esté en el Supabase del club (Fase 3). */
const RECORDATORIOS_LISTOS = false;
import { getSupabase } from '../../lib/supabaseClient';
import { Switch } from '../core/Switch';

/** Clave pública para las notificaciones (la privada vive solo en Supabase). */
const VAPID_PUBLIC = 'BL880sNYXYq0dlKYTcnNZx3I6Km2mARnkNYPtFLT7rnEo9i9V_xJ2bZK_0OGAF7laC8EIFr7JVpeisEiPkIXOM0';

interface Prefs {
  anticipacion: 0 | 15 | 30 | 60;
  avisar_habitos: boolean;
  avisar_racha: boolean;
  avisar_biblia: boolean;
}
const PREFS_INICIALES: Prefs = { anticipacion: 0, avisar_habitos: true, avisar_racha: true, avisar_biblia: true };

const ANTICIPACION: { v: Prefs['anticipacion']; t: string }[] = [
  { v: 0, t: 'A la hora' },
  { v: 15, t: '15 min antes' },
  { v: 30, t: '30 min antes' },
  { v: 60, t: '1 hora antes' },
];

function soportado(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
function instalada(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
}
function esIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}
function aBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const b64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registroSW(): Promise<ServiceWorkerRegistration> {
  const actual = await navigator.serviceWorker.getRegistration('/');
  return actual ?? navigator.serviceWorker.register('/ecos-sw.js', { scope: '/' });
}

/** Tarjeta de Perfil para activar y ajustar los recordatorios en este dispositivo. */
export function Recordatorios() {
  const [estado, setEstado] = useState<'cargando' | 'apagado' | 'activo' | 'bloqueado' | 'no-soportado' | 'instalar-ios' | 'local'>(
    'cargando',
  );
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(PREFS_INICIALES);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!usaSupabase() || !RECORDATORIOS_LISTOS) return setEstado('local');
      if (esIos() && !instalada()) return setEstado('instalar-ios');
      if (!soportado()) return setEstado('no-soportado');
      if (Notification.permission === 'denied') return setEstado('bloqueado');
      try {
        const reg = await registroSW();
        const sub = await reg.pushManager.getSubscription();
        if (!sub) return setEstado('apagado');
        setEndpoint(sub.endpoint);
        const { data } = await getSupabase()
          .from('life_push_subscriptions')
          .select('anticipacion, avisar_habitos, avisar_racha, avisar_biblia')
          .eq('endpoint', sub.endpoint)
          .maybeSingle();
        if (data) {
          setPrefs(data as Prefs);
          setEstado('activo');
        } else setEstado('apagado');
      } catch {
        setEstado('apagado');
      }
    })();
  }, []);

  async function activar() {
    setBusy(true);
    setErr(null);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        setEstado(permiso === 'denied' ? 'bloqueado' : 'apagado');
        return;
      }
      const reg = await registroSW();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(VAPID_PUBLIC) }));
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const { error } = await getSupabase()
        .from('life_push_subscriptions')
        .upsert({
          endpoint: j.endpoint,
          p256dh: j.keys.p256dh,
          auth: j.keys.auth,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota',
          ...prefs,
        });
      if (error) throw error;
      setEndpoint(j.endpoint);
      setEstado('activo');
    } catch {
      setErr('No se pudieron activar los recordatorios. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function desactivar() {
    setBusy(true);
    setErr(null);
    try {
      const reg = await registroSW();
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await getSupabase().from('life_push_subscriptions').delete().eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      setEndpoint(null);
      setEstado('apagado');
    } catch {
      setErr('No se pudieron apagar los recordatorios. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function cambiar(p: Partial<Prefs>) {
    const nuevo = { ...prefs, ...p };
    setPrefs(nuevo);
    if (!endpoint) return;
    const { error } = await getSupabase().from('life_push_subscriptions').update(p).eq('endpoint', endpoint);
    if (error) setErr('No se pudo guardar el cambio.');
  }

  if (estado === 'cargando' || estado === 'local') return null;

  return (
    <Card title="Recordatorios">
      {estado === 'instalar-ios' && (
        <p className="ui-muted">
          En iPhone, los recordatorios funcionan cuando la app está <strong>instalada</strong>. Instálala (Compartir → Agregar a
          inicio), ábrela desde el ícono y vuelve aquí.
        </p>
      )}
      {estado === 'no-soportado' && <p className="ui-muted">Este navegador no permite recordatorios. Prueba en Chrome o instalando la app.</p>}
      {estado === 'bloqueado' && (
        <p className="ui-muted">
          Bloqueaste las notificaciones de ECOS Life. Para activarlas, permítelas en los ajustes del navegador o del celular y vuelve
          aquí.
        </p>
      )}
      {estado === 'apagado' && (
        <>
          <p className="ui-muted">
            Tembo te avisa a la hora de tus hábitos (ej. <i>“Gym a las 6:30 a. m. · Pierna”</i>) y en la noche si tu racha está en
            riesgo. Para que te avise de un hábito, ponle hora en “Personalizar hora y detalle por día”.
          </p>
          <Button block onClick={() => void activar()} disabled={busy}>
            {busy ? 'Activando…' : '🔔 Activar recordatorios'}
          </Button>
        </>
      )}
      {estado === 'activo' && (
        <>
          <p className="ui-muted">✅ Activos en este dispositivo.</p>
          <div className="ui-field">
            <span className="core-field-label">¿Cuándo avisarte de un hábito?</span>
            <div className="core-segment" role="radiogroup" aria-label="Anticipación">
              {ANTICIPACION.map((a) => (
                <button key={a.v} type="button" role="radio" aria-checked={prefs.anticipacion === a.v} onClick={() => void cambiar({ anticipacion: a.v })}>
                  {a.t}
                </button>
              ))}
            </div>
          </div>
          <Switch checked={prefs.avisar_habitos} onChange={(v) => void cambiar({ avisar_habitos: v })} label="Hábitos con hora" />
          <Switch
            checked={prefs.avisar_racha}
            onChange={(v) => void cambiar({ avisar_racha: v })}
            label="🔥 Racha en riesgo"
            hint="A las 8:00 p. m., si te falta un hábito de racha."
          />
          <Switch
            checked={prefs.avisar_biblia}
            onChange={(v) => void cambiar({ avisar_biblia: v })}
            label="📖 Lectura bíblica"
            hint="A las 7:00 p. m., si aún no la marcaste."
          />
          <Button variant="ghost" block onClick={() => void desactivar()} disabled={busy}>
            Apagar recordatorios en este dispositivo
          </Button>
        </>
      )}
      {err && (
        <p className="core-error" role="alert">
          {err}
        </p>
      )}
    </Card>
  );
}
