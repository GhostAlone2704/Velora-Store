import { BRAND } from '../landing/assets.js';

/** Marca "V" (reemplázala por tu SVG real cuando lo tengas). */
export function VMark({ className }) {
  return (
    <svg className={className} viewBox="0 0 60 40" aria-hidden="true">
      <path d="M2 2h10l18 25L48 2h10L30 38Z" fill="currentColor" />
      <path d="M19 2l11 15 11-15" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** Logo VELORA · size: sm | md | xl · markBelow: la "V" va debajo del nombre (escena final de la intro). */
export default function Logo({ size = 'sm', markBelow = false, inline = false }) {
  const mark = <VMark className="vl-logo__mark" />;
  return (
    <span className={`vl-logo vl-logo--${size} ${inline ? 'vl-logo--row' : ''}`} role="img" aria-label={`${BRAND.nombre} ${BRAND.sub}`}>
      {!markBelow && mark}
      <span className="vl-logo__word">{BRAND.nombre}</span>
      <span className="vl-logo__sub">{BRAND.sub}</span>
      {markBelow && mark}
    </span>
  );
}
