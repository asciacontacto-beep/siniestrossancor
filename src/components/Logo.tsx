/**
 * Marca de la app: un documento (denuncia) con un check, sobre un cuadrado con
 * degradé y un brillo que barre suave. Sin emojis.
 */
export default function Logo({ size = 40 }: { size?: number }) {
  const radio = Math.round(size * 0.26);
  const glifo = Math.round(size * 0.56);
  return (
    <span className="logo" style={{ width: size, height: size, borderRadius: radio }}>
      <svg width={glifo} height={glifo} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 3h6.2L18 7.6V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"
          fill="rgba(255,255,255,0.16)"
          stroke="#fff"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M13 3v4.4h4.4" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
        <path
          d="M8.8 13.6l2.1 2.1 4-4.6"
          stroke="#fff"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
