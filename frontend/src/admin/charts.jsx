import { useEffect, useId, useRef, useState } from 'react';

export const moneda = (n) => `S/ ${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const entero = (n) => Number(n || 0).toLocaleString('en-US');

/** Curva suave que pasa por todos los puntos sin "pasarse" de los valores vecinos (no baja de cero). */
function curva(p) {
  if (p.length < 2) return '';
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    const lo = Math.min(b[1], c[1]), hi = Math.max(b[1], c[1]);
    const y1 = Math.min(hi, Math.max(lo, b[1] + (c[1] - a[1]) / 6));
    const y2 = Math.min(hi, Math.max(lo, c[1] - (e[1] - b[1]) / 6));
    d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${y1.toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${y2.toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return d;
}

/** Miniatura de tendencia de las tarjetas. */
export function Sparkline({ datos, ancho = 120, alto = 46 }) {
  const id = useId().replace(/:/g, '');
  if (!datos || datos.length < 2) return null;
  const nums = datos.map(Number);
  const min = Math.min(...nums), max = Math.max(...nums);
  const pts = nums.map((v, i) => [(i / (nums.length - 1)) * ancho, max === min ? alto * 0.6 : alto - 4 - ((v - min) / (max - min)) * (alto - 12)]);
  const linea = curva(pts);
  return (
    <svg className="va-spark" viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" focusable="false">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".3" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <path d={`${linea} L${ancho},${alto} L0,${alto} Z`} fill={`url(#${id})`} />
      <path d={linea} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** Paso "redondo" del eje vertical (1, 2, 2.5, 5 × potencia de 10) para unas 4 divisiones. */
const paso = (max) => { const bruto = max / 4; const mag = 10 ** Math.floor(Math.log10(bruto)); return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= bruto); };
const etiquetaY = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(2)}k` : `${v}`);
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
// Formatos fijos (no dependen del idioma del sistema): "01 oct" y "30 Oct, 10:24 AM"
const etiquetaDia = (dia) => { const [, m, d] = dia.split('-'); return `${d} ${MESES[+m - 1]}`; };
export const fechaHora = (iso) => {
  const f = new Date(iso); const h = f.getHours(); const mes = MESES[f.getMonth()];
  return `${String(f.getDate()).padStart(2, '0')} ${mes[0].toUpperCase()}${mes.slice(1)}, ${((h + 11) % 12) + 1}:${String(f.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Ventas por día: curva con área, cuadrícula y globo con el valor (por defecto en el punto más alto; sigue al mouse o al dedo). */
export function LineChart({ datos, alto = 232 }) {
  const caja = useRef(null);
  const id = useId().replace(/:/g, '');
  const [ancho, setAncho] = useState(720);
  const [sel, setSel] = useState(null);

  useEffect(() => {
    const el = caja.current;
    if (!el) return undefined;
    const medir = () => setAncho(Math.max(300, el.clientWidth));
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const M = { t: 20, r: 18, b: 30, l: 42 };
  const W = ancho - M.l - M.r, H = alto - M.t - M.b;
  const n = datos.length;
  const max = Math.max(0, ...datos.map((d) => Number(d.total)));
  const p = paso(max > 0 ? max : 1000);
  const tope = Math.max(p, Math.ceil((max || 1) / p) * p);
  const marcas = Array.from({ length: Math.round(tope / p) + 1 }, (_, i) => i * p);
  const x = (i) => M.l + (n < 2 ? W / 2 : (i * W) / (n - 1));
  const y = (v) => M.t + H * (1 - v / tope);
  const pts = datos.map((d, i) => [x(i), y(Number(d.total))]);
  const linea = curva(pts);
  const pico = datos.reduce((m, d, i) => (Number(d.total) > Number(datos[m].total) ? i : m), 0);
  const i = sel ?? pico;
  const total = datos.reduce((s, d) => s + Number(d.total), 0);
  const cada = Math.max(1, Math.round(n / 10));
  const ejeX = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (n - 1))))];

  const mover = (clientX) => {
    if (n < 2) return;
    const r = caja.current.getBoundingClientRect();
    setSel(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left - M.l) / W) * (n - 1)))));
  };

  if (!n) return null;
  return (
    <div ref={caja} className="va-chart" style={{ height: alto }}
         onMouseMove={(e) => mover(e.clientX)} onMouseLeave={() => setSel(null)}
         onTouchStart={(e) => mover(e.touches[0].clientX)} onTouchMove={(e) => mover(e.touches[0].clientX)} onTouchEnd={() => setSel(null)}>
      <svg width={ancho} height={alto} role="img" aria-label={`Ventas de los últimos ${n} días: ${moneda(total)} en total`}>
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--va-gold)" stopOpacity=".38" /><stop offset="1" stopColor="var(--va-gold)" stopOpacity="0" /></linearGradient></defs>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={ancho - M.r} y1={y(v)} y2={y(v)} className="va-chart__grid" />
            <text x={M.l - 10} y={y(v) + 4} textAnchor="end" className="va-chart__txt">{etiquetaY(v)}</text>
          </g>
        ))}
        {ejeX.map((k) => <text key={k} x={x(k)} y={alto - 8} textAnchor={k === 0 ? 'start' : k === n - 1 ? 'end' : 'middle'} className="va-chart__txt">{etiquetaDia(datos[k].dia)}</text>)}
        {n > 1 && <><path d={`${linea} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${id})`} /><path d={linea} className="va-chart__linea" /></>}
        {pts.map(([px, py], k) => (k % cada === 0 ? <circle key={k} cx={px} cy={py} r="3" className="va-chart__punto" /> : null))}
        <line x1={x(i)} x2={x(i)} y1={y(Number(datos[i].total))} y2={y(0)} className="va-chart__guia" />
        <circle cx={x(i)} cy={y(Number(datos[i].total))} r="6" className="va-chart__activo" />
      </svg>
      <div className="va-tip" style={{ left: x(i), top: y(Number(datos[i].total)) - 14 }} aria-hidden="true">
        <strong>{moneda(datos[i].total)}</strong><span>{etiquetaDia(datos[i].dia)}</span>
      </div>
    </div>
  );
}
