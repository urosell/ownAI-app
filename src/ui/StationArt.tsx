// Ilustraciones pequeñas de cada estación para la barra inferior (SVG plano, misma paleta que la plastilina).
import type { ReactNode } from 'react';

const K = '#2e2a3a'; // contorno
const stroke = { stroke: K, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Color de acento de cada estación (fondo de la viñeta y borde al seleccionarla). */
export const STATION_TONE: Record<string, string> = {
  pc: '#7fa8f0',
  rack: '#5fd3bc',
  annotators: '#ff6fa8',
  data: '#c9a06a',
  whiteboard: '#b98cf0',
  door: '#f5a623',
  models: '#ff6fa8',
  compute: '#5fd3bc',
  api: '#f5c542',
  chat: '#ffb84d',
  cloud: '#6aa9ff',
  analytics: '#7fa8f0',
  hype: '#ff6fa8',
  board: '#b98cf0',
  research: '#9fd36a',
  talent: '#7fa8f0',
  frontier: '#5fd3bc',
  inbox: '#7fa8f0',
  log: '#c9a06a',
  game: '#a7a1b8',
};

const ART: Record<string, ReactNode> = {
  // Monitor con teclado
  pc: (
    <>
      <rect x="14" y="5" width="36" height="23" rx="3" fill="#3a3450" {...stroke} />
      <rect x="18" y="9" width="28" height="15" rx="1.5" fill="#7fa8f0" />
      <path d="M21 14h12M21 18h18" stroke="#e8f0ff" strokeWidth="2" strokeLinecap="round" />
      <rect x="29" y="28" width="6" height="4" fill="#3a3450" {...stroke} />
      <rect x="18" y="32" width="28" height="4" rx="2" fill="#5b5470" {...stroke} />
    </>
  ),
  // Tarjeta gráfica con dos ventiladores
  rack: (
    <>
      <rect x="8" y="11" width="48" height="19" rx="4" fill="#3a3450" {...stroke} />
      <circle cx="22" cy="20.5" r="6.5" fill="#8d8aa0" {...stroke} />
      <circle cx="40" cy="20.5" r="6.5" fill="#8d8aa0" {...stroke} />
      <path d="M22 15v11M16.5 20.5h11M40 15v11M34.5 20.5h11" stroke={K} strokeWidth="1.5" />
      <circle cx="52" cy="14.5" r="1.8" fill="#5fd3bc" />
      <path d="M12 30v4M18 30v4M24 30v4" {...stroke} />
    </>
  ),
  // Dos personas con portátil
  annotators: (
    <>
      <circle cx="21" cy="12" r="6" fill="#f1c7a5" {...stroke} />
      <path d="M12 32c0-7 4-11 9-11s9 4 9 11z" fill="#ff6fa8" {...stroke} />
      <circle cx="43" cy="12" r="6" fill="#a86b48" {...stroke} />
      <path d="M34 32c0-7 4-11 9-11s9 4 9 11z" fill="#5fd3bc" {...stroke} />
      <path d="M24 34h16l3-8H27z" fill="#5b5470" {...stroke} />
    </>
  ),
  // Caja de cartón con discos
  data: (
    <>
      <path d="M12 16h40v18H12z" fill="#c9a06a" {...stroke} />
      <path d="M12 16l6-8h28l6 8" fill="#e0bd8a" {...stroke} />
      <path d="M28 16v6h8v-6" fill="#f2ede4" {...stroke} />
      <ellipse cx="32" cy="9" rx="9" ry="3" fill="#8d8aa0" {...stroke} />
    </>
  ),
  // Pizarra con fórmula y pósits
  whiteboard: (
    <>
      <rect x="9" y="5" width="46" height="27" rx="2" fill="#f2ede4" {...stroke} />
      <path d="M14 13c4-4 6 4 10 0M14 21h14M14 26h9" stroke="#3f6a8a" strokeWidth="2" strokeLinecap="round" fill="none" />
      <rect x="37" y="10" width="8" height="8" fill="#f5a623" {...stroke} />
      <rect x="44" y="20" width="8" height="8" fill="#ff6fa8" {...stroke} />
      <path d="M20 32l-3 5M44 32l3 5" {...stroke} />
    </>
  ),
  // Cartel publicitario con estrella
  door: (
    <>
      <path d="M18 28v9M46 28v9" {...stroke} />
      <rect x="8" y="5" width="48" height="24" rx="3" fill="#c8925a" {...stroke} />
      <rect x="12" y="9" width="40" height="16" rx="1.5" fill="#2b2350" />
      <path d="M32 11l2 4.2 4.6.6-3.3 3.2.8 4.6L32 21.4l-4.1 2.2.8-4.6-3.3-3.2 4.6-.6z" fill="#ffe08a" />
      {[10, 18, 26, 34, 42, 50].map((x) => (
        <circle key={x} cx={x + 2} cy="5" r="1.6" fill="#fff3c4" stroke={K} strokeWidth="1" />
      ))}
    </>
  ),
  // Red neuronal en una pantalla
  models: (
    <>
      <rect x="8" y="4" width="48" height="30" rx="4" fill="#1f1c29" {...stroke} />
      <path d="M18 12l14 7-14 7M32 19l14-7M32 19l14 7M18 12l14-7M18 26l14 7" stroke="#5b5470" strokeWidth="1.5" />
      {[
        [18, 12],
        [18, 26],
        [32, 19],
        [46, 12],
        [46, 26],
      ].map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r="4" fill={k === 2 ? '#ff6fa8' : '#b98cf0'} {...stroke} />
      ))}
    </>
  ),
  // Rack de servidores con LEDs
  compute: (
    <>
      <rect x="20" y="3" width="24" height="34" rx="3" fill="#34303f" {...stroke} />
      {[8, 16, 24].map((y) => (
        <g key={y}>
          <rect x="24" y={y} width="16" height="5" rx="1" fill="#5b5470" />
          <circle cx="37" cy={y + 2.5} r="1.4" fill="#5fd3bc" />
        </g>
      ))}
      <path d="M10 30c3-2 3-6 0-8M54 30c-3-2-3-6 0-8" stroke="#5fd3bc" strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  ),
  // Montón de monedas y billete
  api: (
    <>
      <rect x="30" y="8" width="24" height="15" rx="2" fill="#9fd36a" {...stroke} transform="rotate(-10 42 15)" />
      <circle cx="42" cy="15" r="3.5" fill="#7fb64f" />
      {[30, 25, 20, 15].map((y) => (
        <ellipse key={y} cx="22" cy={y} rx="11" ry="4" fill="#f5c542" {...stroke} />
      ))}
      <text x="22" y="17.5" textAnchor="middle" fontSize="7" fontWeight="900" fill={K}>
        €
      </text>
    </>
  ),
  // Móvil con burbujas de chat
  chat: (
    <>
      <rect x="23" y="3" width="18" height="34" rx="4" fill="#3a3450" {...stroke} />
      <rect x="26" y="8" width="12" height="23" rx="1.5" fill="#fff3dc" />
      <rect x="27.5" y="10" width="8" height="4.5" rx="2" fill="#ffb84d" />
      <rect x="29" y="16.5" width="8" height="4.5" rx="2" fill="#5fd3bc" />
      <rect x="27.5" y="23" width="6" height="4.5" rx="2" fill="#ffb84d" />
      <circle cx="32" cy="34" r="1.3" fill="#a7a1b8" />
      <path d="M45 10c4 0 7 2.5 7 5.5S49 21 45 21l-3 3v-3.5c-2-1-3-2.7-3-5 0-3 2.5-5.5 6-5.5z" fill="#ff6fa8" {...stroke} />
      <text x="45.5" y="18" textAnchor="middle" fontSize="7" fontWeight="900" fill={K}>
        €
      </text>
    </>
  ),
  // Nube con edificios corporativos debajo
  cloud: (
    <>
      <path d="M18 20c-4 0-6-3-6-5.5S14.5 9 18 9.5C19 5.5 23 3.5 27 4.5c3-3.5 9-3 11 1.5 4-1 8 1.5 8 6 3 .5 5 3 5 5s-2 3-5 3z" fill="#e8f0ff" {...stroke} />
      <path d="M32 20v6M24 20v6M40 20v6" stroke="#6aa9ff" strokeWidth="2" strokeDasharray="2 2" />
      <rect x="17" y="26" width="12" height="11" fill="#6aa9ff" {...stroke} />
      <rect x="30" y="23" width="10" height="14" fill="#7fa8f0" {...stroke} />
      <rect x="41" y="28" width="8" height="9" fill="#5b5470" {...stroke} />
      {[19.5, 24].map((x) => [29, 33].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="2.5" height="2" fill="#fff3dc" />))}
      {[33, 33].map((x, i) => <rect key={i} x={x + i * 3} y="27" width="2" height="2" fill="#fff3dc" />)}
    </>
  ),
  // Panel con barras y una línea que sube
  analytics: (
    <>
      <rect x="10" y="5" width="44" height="28" rx="3" fill="#2e2a3a" {...stroke} />
      <rect x="16" y="20" width="5" height="9" fill="#5fd3bc" />
      <rect x="24" y="15" width="5" height="14" fill="#ffb84d" />
      <rect x="32" y="18" width="5" height="11" fill="#6aa9ff" />
      <rect x="40" y="11" width="5" height="18" fill="#ff6fa8" />
      <path d="M15 16l9-5 8 3 13-6" fill="none" stroke="#f5c542" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="45" cy="8" r="1.8" fill="#f5c542" />
      <rect x="29" y="33" width="6" height="3" fill="#5b5470" {...stroke} />
    </>
  ),
  // Megáfono con ondas
  hype: (
    <>
      <path d="M12 16h7l18-9v24l-18-9h-7z" fill="#f5a623" {...stroke} />
      <path d="M17 22l3 10h5l-2-10" fill="#e2574c" {...stroke} />
      <path d="M43 12c3 2 3 10 0 12M48 8c5 4 5 16 0 20" stroke="#ff6fa8" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </>
  ),
  // Mesa de juntas con gráfica al alza
  board: (
    <>
      <rect x="10" y="4" width="30" height="18" rx="2" fill="#1f1c29" {...stroke} />
      <path d="M14 18l6-5 5 3 9-8" stroke="#9fd36a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M30 8h4v4" stroke="#9fd36a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <ellipse cx="38" cy="30" rx="18" ry="5" fill="#7a4a2a" {...stroke} />
      {[24, 34, 44, 52].map((x) => (
        <circle key={x} cx={x} cy={x % 20 === 4 ? 24 : 25} r="3" fill="#3a3550" {...stroke} />
      ))}
    </>
  ),
  // Matraz con burbujas
  research: (
    <>
      <path d="M27 5h10M29 5v10l-11 17a3 3 0 002.6 4.5h22.8A3 3 0 0046 32L35 15V5" fill="#f2ede4" {...stroke} />
      <path d="M22.5 27h19l3.5 5.5a2 2 0 01-1.7 3H20.7a2 2 0 01-1.7-3z" fill="#9fd36a" />
      <circle cx="30" cy="30" r="1.8" fill="#f2ede4" />
      <circle cx="36" cy="27" r="1.3" fill="#f2ede4" />
      <circle cx="47" cy="10" r="2.5" fill="#b98cf0" {...stroke} />
      <circle cx="52" cy="18" r="1.8" fill="#ff6fa8" {...stroke} />
    </>
  ),
  // Tarjeta de candidato con estrella
  talent: (
    <>
      <rect x="10" y="6" width="44" height="28" rx="4" fill="#f2ede4" {...stroke} />
      <circle cx="23" cy="16" r="5" fill="#d9a07a" {...stroke} />
      <path d="M15 29c0-5 3.5-7.5 8-7.5s8 2.5 8 7.5" fill="#7fa8f0" {...stroke} />
      <path d="M36 14h12M36 20h9" stroke="#5b5470" strokeWidth="2" strokeLinecap="round" />
      <path d="M44 24l1.5 3 3.3.5-2.4 2.3.6 3.3-3-1.6-3 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#f5a623" stroke={K} strokeWidth="1.2" />
    </>
  ),
  // Escudo con tic
  frontier: (
    <>
      <path d="M32 4l17 6v10c0 9-7 15-17 18-10-3-17-9-17-18V10z" fill="#5fd3bc" {...stroke} />
      <path d="M24 20l6 6 11-12" stroke={K} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  // Bocadillos de chat
  inbox: (
    <>
      <path d="M8 8h30a3 3 0 013 3v12a3 3 0 01-3 3H20l-7 6v-6H8a3 3 0 01-3-3V11a3 3 0 013-3z" fill="#7fa8f0" {...stroke} />
      <path d="M12 14h20M12 20h13" stroke="#e8f0ff" strokeWidth="2" strokeLinecap="round" />
      <path d="M44 16h12a3 3 0 013 3v8a3 3 0 01-3 3h-2v5l-6-5h-4a3 3 0 01-3-3v-8a3 3 0 013-3z" fill="#f2ede4" {...stroke} />
    </>
  ),
  // Libreta de registro
  log: (
    <>
      <rect x="16" y="4" width="32" height="32" rx="3" fill="#f2ede4" {...stroke} />
      <path d="M16 4h6v32h-6z" fill="#c9a06a" {...stroke} />
      <path d="M27 12h15M27 18h15M27 24h10M27 30h12" stroke="#5b5470" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  // Disquete
  game: (
    <>
      <path d="M14 5h30l7 7v23a2 2 0 01-2 2H14a2 2 0 01-2-2V7a2 2 0 012-2z" fill="#5b5470" {...stroke} />
      <rect x="20" y="5" width="20" height="10" fill="#d8d3e6" {...stroke} />
      <rect x="33" y="7" width="4" height="6" fill="#5b5470" />
      <rect x="18" y="21" width="28" height="16" rx="1" fill="#f2ede4" {...stroke} />
      <path d="M22 27h20M22 31h14" stroke="#a7a1b8" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
};

export function StationArt({ id }: { id: string }) {
  const art = ART[id];
  if (!art) return null;
  return (
    <svg viewBox="0 0 64 40" className="w-full h-full" aria-hidden>
      {art}
    </svg>
  );
}
