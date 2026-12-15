/**
 * 🔊 Sonidos y vibración de ECOS Life (al marcar un hábito, completar la racha o subir de nivel).
 * Los sonidos se generan aquí mismo (Web Audio), no hay archivos que descargar.
 *
 * - iPhone: el sonido usa el modo "ambiente", así que si el celular está en silencio no suena.
 *   (Safari no permite vibrar desde una web.)
 * - Android: vibra, y el sonido sale con el volumen de multimedia.
 * Cada persona puede apagar sonidos o vibración en Perfil.
 */

export type Momento = 'habito' | 'racha' | 'nivel';

const CLAVE_SONIDO = 'ecos-sonidos';
const CLAVE_VIBRA = 'ecos-vibracion';

function leer(clave: string): boolean {
  try {
    return localStorage.getItem(clave) !== '0';
  } catch {
    return true;
  }
}
function escribir(clave: string, v: boolean) {
  try {
    localStorage.setItem(clave, v ? '1' : '0');
  } catch {
    /* nada */
  }
}

export const sonidosActivos = () => leer(CLAVE_SONIDO);
export const vibracionActiva = () => leer(CLAVE_VIBRA);
export const setSonidos = (v: boolean) => escribir(CLAVE_SONIDO, v);
export const setVibracion = (v: boolean) => escribir(CLAVE_VIBRA, v);
export const puedeVibrar = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    // iPhone: respetar el interruptor de silencio.
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Eco corto (como en un pozo): retardo con poca repetición y un filtro que lo apaga. */
function eco(ac: AudioContext, retardo: number, repeticion: number, mezcla: number): AudioNode {
  const d = ac.createDelay(1);
  const fb = ac.createGain();
  const salida = ac.createGain();
  const filtro = ac.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 2200;
  d.delayTime.value = retardo;
  fb.gain.value = repeticion;
  salida.gain.value = mezcla;
  d.connect(filtro).connect(fb).connect(d);
  filtro.connect(salida).connect(ac.destination);
  return d;
}

/** 💧 Gota grave cayendo al agua, corta y con un eco pequeño. */
function gota(ac: AudioContext) {
  const t = ac.currentTime;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(380, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.045);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g);
  g.connect(ac.destination);
  g.connect(eco(ac, 0.12, 0.22, 0.45));
  o.start(t);
  o.stop(t + 0.1);
}

/** Una nota suave (seno) con un poco de eco. */
function nota(ac: AudioContext, freq: number, inicio: number, dur: number, vol: number) {
  const t = ac.currentTime + inicio;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(ac.destination);
  g.connect(eco(ac, 0.22, 0.3, 0.35));
  const o = ac.createOscillator();
  o.type = 'sine';
  o.frequency.value = freq;
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// [frecuencia, inicio (s), duración (s)]
const MELODIAS: Record<Exclude<Momento, 'habito'>, { notas: [number, number, number][]; vol: number }> = {
  // 🔥 Arpegio cálido
  racha: {
    vol: 0.11,
    notas: [
      [261.63, 0, 0.35],
      [329.63, 0.12, 0.35],
      [392, 0.24, 0.35],
      [523.25, 0.36, 0.8],
    ],
  },
  // ⭐ Acorde que crece
  nivel: {
    vol: 0.07,
    notas: [
      [196, 0, 1.4],
      [261.63, 0.15, 1.3],
      [329.63, 0.3, 1.2],
      [392, 0.45, 1.1],
      [523.25, 0.6, 1.2],
    ],
  },
};

const VIBRACIONES: Record<Momento, number[]> = {
  habito: [18],
  racha: [40, 60, 40, 60, 140],
  nivel: [60, 50, 60, 50, 60, 50, 220],
};

/** Suena y/o vibra según lo que la persona tenga activado. */
export function celebrar(m: Momento) {
  if (vibracionActiva() && puedeVibrar()) {
    try {
      navigator.vibrate(VIBRACIONES[m]);
    } catch {
      /* nada */
    }
  }
  if (!sonidosActivos()) return;
  const ac = audio();
  if (!ac) return;
  if (m === 'habito') return gota(ac);
  const { notas, vol } = MELODIAS[m];
  for (const [f, i, d] of notas) nota(ac, f, i, d, vol);
}
