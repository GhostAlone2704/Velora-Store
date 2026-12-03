import { useEffect, useRef } from 'react';

/**
 * Cuerda de lámpara antigua que cuelga de la barra de navegación: una cadena de esferas y un colgante.
 * Se arrastra hacia abajo con el mouse (o el dedo); al tirar lo suficiente se dispara el cambio de modo y la
 * cuerda vuelve con un rebote elástico. Con teclado: Enter, Espacio o flecha abajo.
 */
const CX = 18;                 // eje horizontal de la cuerda
const REPOSO = 88;             // altura del colgante en reposo
const MAX = 64;                // recorrido máximo al tirar
const UMBRAL = 34;             // píxeles que hay que tirar para encender/apagar
const RIGIDEZ = 190;           // muelle: fuerza de retorno
const AMORTIGUACION = 8.5;     // muelle: fricción (rebota ~3 veces)
const CUENTAS = Array.from({ length: 14 }, (_, i) => -70 + i * 11);   // esferas desde fuera de la vista hasta el colgante

export default function LampCord({ oscuro, onTirar }) {
  const caja = useRef(null);
  const giro = useRef(null);
  const mov = useRef(null);
  const alTirar = useRef(onTirar);
  alTirar.current = onTirar;
  const s = useRef({ dy: 0, vy: 0, ang: 0, raf: 0, y0: 0, disparado: false, ultimo: { y: 0, t: 0 }, quitar: null });

  const pintar = () => {
    const e = s.current;
    mov.current?.setAttribute('transform', `translate(0 ${e.dy.toFixed(2)})`);
    giro.current?.setAttribute('transform', `rotate(${e.ang.toFixed(2)} ${CX} 0)`);
  };

  /** Muelle amortiguado + pequeño vaivén lateral que se apaga solo. */
  const soltar = () => {
    const e = s.current;
    cancelAnimationFrame(e.raf);
    const amplitud = Math.min(7, Math.abs(e.dy) / 9);
    let t = 0;
    let previo = performance.now();
    const paso = (ahora) => {
      const dt = Math.min(0.033, (ahora - previo) / 1000);
      previo = ahora; t += dt;
      e.vy += (-RIGIDEZ * e.dy - AMORTIGUACION * e.vy) * dt;
      e.dy += e.vy * dt;
      e.ang = amplitud * Math.exp(-t * 2.4) * Math.sin(t * 9);
      pintar();
      if (Math.abs(e.dy) < 0.15 && Math.abs(e.vy) < 1 && t > 0.3) { e.dy = 0; e.ang = 0; e.vy = 0; pintar(); return; }
      e.raf = requestAnimationFrame(paso);
    };
    e.raf = requestAnimationFrame(paso);
  };

  const alPresionar = (ev) => {
    if (ev.button > 0) return;
    ev.preventDefault();
    const e = s.current;
    cancelAnimationFrame(e.raf);
    e.disparado = false;
    e.y0 = ev.clientY - e.dy;
    e.ultimo = { y: ev.clientY, t: performance.now() };
    caja.current?.classList.add('is-drag');

    const mover = (m) => {
      const bruto = m.clientY - e.y0;                                           // lo que el dedo ha recorrido
      const dy = bruto <= 0 ? bruto * 0.1 : Math.min(bruto, 40) + Math.max(0, bruto - 40) * 0.25;   // resistencia al estirar
      e.dy = Math.min(dy, MAX);
      const ahora = performance.now();
      e.vy = Math.max(-600, Math.min(600, ((m.clientY - e.ultimo.y) / Math.max(1, ahora - e.ultimo.t)) * 1000));
      e.ultimo = { y: m.clientY, t: ahora };
      pintar();
      if (!e.disparado && bruto >= UMBRAL) { e.disparado = true; alTirar.current(); }   // un tirón = un cambio
    };
    const fin = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
      e.quitar = null;
      caja.current?.classList.remove('is-drag');
      soltar();
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
    e.quitar = fin;
  };

  const alTecla = (ev) => {
    if (!['Enter', ' ', 'ArrowDown'].includes(ev.key)) return;
    ev.preventDefault();
    const e = s.current;
    cancelAnimationFrame(e.raf);
    e.dy = 44; e.vy = 0;
    pintar();
    alTirar.current();
    soltar();
  };

  // Un único empujoncito de bienvenida para que se note que la cuerda se puede tirar
  useEffect(() => {
    let t;
    try {
      if (!localStorage.getItem('velora-cord-hint')) {
        t = setTimeout(() => { s.current.dy = 14; pintar(); soltar(); localStorage.setItem('velora-cord-hint', '1'); }, 2400);
      }
    } catch { /* sin almacenamiento: sin pista */ }
    const e = s.current;
    return () => { clearTimeout(t); cancelAnimationFrame(e.raf); e.quitar?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={caja} className="vcord" role="switch" aria-checked={oscuro} tabIndex={0}
         aria-label="Modo oscuro. Tira de la cuerda para cambiar" title="Tira de la cuerda"
         onPointerDown={alPresionar} onKeyDown={alTecla}>
      <svg viewBox="0 0 36 172" focusable="false" aria-hidden="true">
        <defs>
          <radialGradient id="vcord-esfera" cx="35%" cy="30%" r="75%">
            <stop offset="0" style={{ stopColor: 'var(--cord-hi)' }} />
            <stop offset="1" style={{ stopColor: 'var(--cord-lo)' }} />
          </radialGradient>
          <radialGradient id="vcord-luz" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#ffd98a" stopOpacity=".85" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g ref={giro}>
          <g ref={mov}>
            <line x1={CX} x2={CX} y1="-80" y2={REPOSO} className="vcord__hilo" />
            {CUENTAS.map((y) => <circle key={y} cx={CX} cy={y} r="3.1" fill="url(#vcord-esfera)" />)}
            <circle className="vcord__luz" cx={CX} cy={REPOSO + 6} r="17" fill="url(#vcord-luz)" />
            <circle cx={CX} cy={REPOSO + 6} r="8" fill="url(#vcord-esfera)" />
            <ellipse cx={CX - 2.6} cy={REPOSO + 3} rx="2.4" ry="1.7" fill="#fff" opacity=".55" />
          </g>
        </g>
        <rect x={CX - 8} y="0" width="16" height="5" rx="2.2" fill="url(#vcord-esfera)" />
      </svg>
    </div>
  );
}
