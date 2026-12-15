import { useEffect, useState } from 'react';
import { Button, Card } from '../../components/ui';

/** Evento de Chrome/Android para ofrecer instalar la app (no está en los tipos de TS). */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function yaInstalada(): boolean {
  if (typeof window === 'undefined') return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
}

function esCelular(): boolean {
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

function esIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function Pasos() {
  return esIos() ? (
    <ol className="instalar-pasos">
      <li>
        Abre esta página en <strong>Safari</strong>.
      </li>
      <li>
        Toca <strong>Compartir</strong> <span aria-hidden="true">(el cuadro con la flecha ↑)</span>.
      </li>
      <li>
        Elige <strong>Agregar a inicio</strong> y luego <strong>Agregar</strong>.
      </li>
    </ol>
  ) : (
    <ol className="instalar-pasos">
      <li>
        Abre el menú del navegador <span aria-hidden="true">(⋮)</span>.
      </li>
      <li>
        Elige <strong>Instalar app</strong> o <strong>Agregar a pantalla de inicio</strong>.
      </li>
    </ol>
  );
}

/**
 * Invitación a instalar ECOS Life. Solo aparece si la app se abrió desde el navegador.
 * En Android usa el botón nativo de instalar; en iPhone explica Compartir → Agregar a inicio.
 * - variante "perfil": tarjeta en Perfil.
 * - variante "entrada": aviso compacto en la pantalla de entrar / crear cuenta (solo en celular).
 */
export function InstalarApp({ variante = 'perfil' }: { variante?: 'perfil' | 'entrada' }) {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [instalada, setInstalada] = useState(yaInstalada);
  const [verPasos, setVerPasos] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    const onInstalada = () => setInstalada(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalada);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalada);
    };
  }, []);

  if (instalada) return null;
  if (variante === 'entrada' && !esCelular() && !evento) return null;

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    const r = await evento.userChoice;
    if (r.outcome === 'accepted') setInstalada(true);
    setEvento(null);
  }

  if (variante === 'entrada') {
    return (
      <section className="instalar-entrada" aria-label="Instalar la app">
        <div className="instalar-entrada-top">
          <span className="instalar-entrada-icono" aria-hidden="true">
            📲
          </span>
          <div>
            <strong>Instala ECOS Life en tu celular</strong>
            <span>Con su ícono y a pantalla completa.</span>
          </div>
        </div>
        {evento ? (
          <Button block variant="ghost" onClick={() => void instalar()}>
            Instalar ahora
          </Button>
        ) : verPasos ? (
          <Pasos />
        ) : (
          <Button block variant="ghost" onClick={() => setVerPasos(true)}>
            ¿Cómo la instalo?
          </Button>
        )}
      </section>
    );
  }

  return (
    <Card title="Instala ECOS Life">
      <p className="ui-muted">Tenla en tu pantalla de inicio, con su ícono y a pantalla completa, como una app más.</p>
      {evento ? (
        <Button block onClick={() => void instalar()}>
          Instalar en este dispositivo
        </Button>
      ) : (
        <Pasos />
      )}
    </Card>
  );
}
