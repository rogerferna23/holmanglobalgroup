// Íconos de línea simples (sin librería). Usan currentColor.
import type { ReactNode } from 'react';

function Svg({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconHoy = () => (
  <Svg>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Svg>
);
export const IconAreas = () => (
  <Svg>
    <rect x="3.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="2" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="2" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="2" />
  </Svg>
);
export const IconMetas = () => (
  <Svg>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" />
  </Svg>
);
export const IconDiario = () => (
  <Svg>
    <path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5Z" />
    <path d="M8.5 8h6M8.5 11.5h6M8.5 15h3.5" />
  </Svg>
);
export const IconPerfil = () => (
  <Svg>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20c1.2-3.6 4.1-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
  </Svg>
);
export const IconChevronLeft = ({ size = 20 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </Svg>
);
export const IconChevronRight = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M9.5 5.5 16 12l-6.5 6.5" />
  </Svg>
);
export const IconPlus = ({ size = 18 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconFlame = ({ size = 22 }: { size?: number }) => (
  <Svg size={size}>
    <path d="M12 21c-3.6 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.6 4-8.8.3 2 1.4 3.2 2.6 3.9.4-2.5 1.6-4.6 3.4-6.4.2 3.1 3 5.6 3 10.1 0 4.2-2.9 7.4-6.5 7.4Z" />
  </Svg>
);
