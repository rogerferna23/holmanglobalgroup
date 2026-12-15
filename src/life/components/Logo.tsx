import { useId } from 'react';

// Logo ECOS Life: placa de vidrio oscuro en 3D (opción "C · Vidrio oscuro", elegida el 2026-11-06).
// Cara oscura con luz suave arriba a la izquierda, reflejo diagonal, canto dorado metálico y
// letras grabadas. La placa es oscura en ambos temas; `variant` solo ajusta la sombra.
// Si cambias el diseño, actualiza también public/icon.svg (favicon e ícono de la app).

export function LogoIcon({ size = 64, variant = 'oscuro' }: { size?: number; variant?: 'oscuro' | 'claro' }) {
  // Ids únicos: el logo puede aparecer varias veces en la misma página.
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const sombra = variant === 'oscuro' ? 0.5 : 0.28;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label="ECOS Life">
      <defs>
        <linearGradient id={id('oro')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFE38A" />
          <stop offset="0.35" stopColor="#F0B800" />
          <stop offset="0.7" stopColor="#9A6E00" />
          <stop offset="1" stopColor="#E7B53A" />
        </linearGradient>
        <linearGradient id={id('oroTexto')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9A6" />
          <stop offset="1" stopColor="#C99400" />
        </linearGradient>
        <radialGradient id={id('cara')} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#26313E" />
          <stop offset="0.6" stopColor="#121A23" />
          <stop offset="1" stopColor="#0A0F15" />
        </radialGradient>
        <linearGradient id={id('brillo')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="0.46" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={id('sombra')} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#000" floodOpacity={sombra} />
        </filter>
        <filter id={id('grabado')}>
          <feDropShadow dx="0" dy="-0.6" stdDeviation="0" floodColor="#000" floodOpacity="0.8" />
          <feDropShadow dx="0" dy="0.7" stdDeviation="0" floodColor="#FFFFFF" floodOpacity="0.18" />
        </filter>
      </defs>
      <g filter={`url(#${id('sombra')})`}>
        <rect x="10" y="8" width="100" height="100" rx="24" fill={`url(#${id('cara')})`} />
      </g>
      <rect x="10" y="8" width="100" height="100" rx="24" fill={`url(#${id('brillo')})`} />
      <rect x="10.6" y="8.6" width="98.8" height="98.8" rx="23.4" fill="none" stroke={`url(#${id('oro')})`} strokeWidth="1.2" />
      <g filter={`url(#${id('grabado')})`}>
        <text x="60" y="63" textAnchor="middle" fontFamily="Questrial, Helvetica, Arial, sans-serif" fontSize="22" fill="#F4F1EA" letterSpacing="1">
          ECOS
        </text>
        <text
          x="61.6"
          y="77"
          textAnchor="middle"
          fontFamily="Josefin Sans, Helvetica, Arial, sans-serif"
          fontWeight={600}
          fontSize="8.5"
          fill={`url(#${id('oroTexto')})`}
          letterSpacing="3.2"
        >
          LIFE
        </text>
      </g>
    </svg>
  );
}
