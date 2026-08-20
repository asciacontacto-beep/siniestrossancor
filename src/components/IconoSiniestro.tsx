/**
 * Íconos de línea para las opciones de tipo/subtipo de siniestro. SVG propios
 * (stroke = currentColor), sin emojis.
 */
const P: Record<string, React.ReactNode> = {
  car: (
    <>
      <path d="M3 13.5 4.6 8.7A2 2 0 0 1 6.5 7.4h11a2 2 0 0 1 1.9 1.3L21 13.5v4h-2v-1.7H5v1.7H3v-4Z" />
      <path d="M3 13.5h18" />
      <circle cx="7.2" cy="16" r=".9" />
      <circle cx="16.8" cy="16" r=".9" />
    </>
  ),
  cars: (
    <>
      <path d="M2 15l1-3h5l1 3v2H2v-2Z" />
      <path d="M12 15l1-3h5l1 3v2h-7v-2Z" />
      <circle cx="4" cy="17" r=".7" />
      <circle cx="7" cy="17" r=".7" />
      <circle cx="14" cy="17" r=".7" />
      <circle cx="17" cy="17" r=".7" />
    </>
  ),
  flip: (
    <g transform="rotate(168 12 12)">
      <path d="M4 13 5.4 8.9A1.8 1.8 0 0 1 7.1 7.7h9.8a1.8 1.8 0 0 1 1.7 1.2L20 13v3.5h-1.6v-1.4H5.6v1.4H4V13Z" />
      <circle cx="7.6" cy="15" r=".8" />
      <circle cx="16.4" cy="15" r=".8" />
    </g>
  ),
  moto: (
    <>
      <circle cx="5.5" cy="16" r="2.6" />
      <circle cx="18.5" cy="16" r="2.6" />
      <path d="M5.5 16 9 11h4l2.5 5M13 11l1.5-2h2.2M9 11H7" />
    </>
  ),
  bike: (
    <>
      <circle cx="6" cy="16" r="3" />
      <circle cx="18" cy="16" r="3" />
      <path d="M6 16l4-6h5M9.5 10H13l2 6M15 10h2" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="5" r="1.7" />
      <path d="M12 8v5m0-2.5-3 5m3-5 3 4M12 10.5l-3-1.5" />
    </>
  ),
  paw: (
    <>
      <ellipse cx="7.5" cy="9.5" rx="1.2" ry="1.6" />
      <ellipse cx="11" cy="8" rx="1.2" ry="1.6" />
      <ellipse cx="14.5" cy="9.5" rx="1.2" ry="1.6" />
      <path d="M11 12c-2 0-3.6 1.6-3.6 3.3S9 18.5 11 18.5s3.6-1.5 3.6-3.2S13 12 11 12Z" />
    </>
  ),
  cone: (
    <>
      <path d="M11 5h2l3.2 13H7.8L11 5Z" />
      <path d="M9.2 12h5.6M8.4 15.5h7.2" />
    </>
  ),
  glass: (
    <>
      <path d="M5 8h14l-1.2 8H6.2L5 8Z" />
      <path d="M12 8v8" />
      <path d="M12 10.5l-1.6 2 1.2 1.5" />
    </>
  ),
  mask: (
    <>
      <path d="M3 10c2.2-1 5.2-1.4 9-1.4s6.8.4 9 1.4c0 3.2-2.1 5.2-5 5.2-1.7 0-2.6-1.1-4-1.1s-2.3 1.1-4 1.1c-2.9 0-5-2-5-5.2Z" />
      <circle cx="8" cy="11.5" r=".7" />
      <circle cx="16" cy="11.5" r=".7" />
    </>
  ),
  partial: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 12V5a7 7 0 0 1 6.06 3.5L12 12Z" fill="currentColor" stroke="none" opacity=".5" />
    </>
  ),
  total: (
    <>
      <circle cx="12" cy="12" r="7" fill="currentColor" stroke="none" opacity=".18" />
      <circle cx="12" cy="12" r="7" />
      <path d="M9 12l2 2 4-4.5" />
    </>
  ),
  hail: (
    <>
      <path d="M7 13.5a3.7 3.7 0 0 1 .4-7.4 4.8 4.8 0 0 1 9.1 1.4A3.3 3.3 0 0 1 16.6 13.5H7Z" />
      <circle cx="9" cy="17.5" r=".6" />
      <circle cx="12.5" cy="17.5" r=".6" />
      <circle cx="10.7" cy="20" r=".6" />
    </>
  ),
  hand: (
    <path d="M8 11.5V6.6a1.3 1.3 0 0 1 2.6 0v4.4m0-.6V5.4a1.3 1.3 0 0 1 2.6 0v5m0-.4V6.4a1.3 1.3 0 0 1 2.6 0v6.2c0 3.1-2 6-5.1 6-2.1 0-3.3-1.2-4.7-3.1l-1.4-1.9a1.3 1.3 0 0 1 2-1.6l1.4 1.3" />
  ),
  flame: (
    <path d="M12 3.5c1 3 4 4.2 4 7.8a4 4 0 0 1-8 0c0-1.8.9-2.8 1.5-3.8.6 1 1.6 1.6 2.6 1.6.4-2-1.1-3.6-.1-5.6Z" />
  ),
  wave: (
    <>
      <path d="M3 11.5c2 0 2 1.5 4.5 1.5S9.5 11.5 12 11.5s2 1.5 4.5 1.5S18.5 11.5 21 11.5" />
      <path d="M3 15.5c2 0 2 1.5 4.5 1.5S9.5 15.5 12 15.5s2 1.5 4.5 1.5S18.5 15.5 21 15.5" />
    </>
  ),
  fist: (
    <>
      <path d="M7 12v-1.5a1.2 1.2 0 0 1 2.4 0V12m0-.5v-2a1.2 1.2 0 0 1 2.4 0V12m0-.5v-2a1.2 1.2 0 0 1 2.4 0V12m0-.7v-1.3a1.2 1.2 0 0 1 2.4 0V14c0 2.8-1.9 4.8-4.8 4.8S7 16.8 7 14v-2Z" />
    </>
  ),
  tornado: (
    <>
      <path d="M4 6h16M6 9.5h12M8.5 13h7M10.5 16.5h3" />
      <path d="M13 16.5 12 20" />
    </>
  ),
  quake: (
    <>
      <path d="M4 20V9l3.5-2.5L11 9v11M13 20v-8l3-2 3 2v8M3 20h18" />
      <path d="M7.5 9 6 12l2 1.5-1 3" />
    </>
  ),
  other: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-3.6-3.6" />
    </>
  ),
};

export default function IconoSiniestro({
  nombre,
  size = 26,
}: {
  nombre: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {P[nombre] ?? P.other}
    </svg>
  );
}
