// ---------------------------------------------------------------------------
// Motor de niebla: dibuja nubes con ruido fractal que descienden por la pantalla.
// Es una función pura (rellena un buffer RGBA), por lo que se puede probar sin navegador.
// ---------------------------------------------------------------------------

// Colores: deben coincidir con --bs-body-bg de cada tema en theme.css
export const CLARO = [251, 243, 233];
export const OSCURO = [18, 16, 14];
const NIEBLA = [96, 86, 78];          // tono gris-pardo de las zonas finas de la nube

// Borde delantero (en alturas de pantalla: 0 = arriba, 1 = abajo). Va de "antes de entrar" a "ya salió".
export const B0 = -0.7;
export const B1 = 2.2;
const SUAVIDAD = 0.62;                // ancho de la zona de bruma alrededor del borde
const TURBULENCIA = 1.3;              // cuánto deforma el ruido grande al borde (masas de nube)
const DETALLE = 0.5;                  // cuánto lo deforma el ruido fino (bordes algodonosos)

// Ritmo: mezcla de lineal y senoidal (arranca y frena suave, pero sin quedarse parada en los extremos)
const K = 0.4;
export const suave = (p) => (1 - K) * p + K * (-(Math.cos(Math.PI * p) - 1) / 2);
export const suaveInv = (e) => {                                    // inversa por bisección (suave es monótona)
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (suave(m) < e) lo = m; else hi = m; }
  return (lo + hi) / 2;
};
export const borde = (p) => B0 + (B1 - B0) * suave(p);
/** Progreso (0..1) en el que el borde de la niebla alcanza la altura y: sirve para sincronizar el cambio de color de cada elemento. */
export const instanteDeAltura = (y) => suaveInv(Math.min(1, Math.max(0, (y + 0.22 - B0) / (B1 - B0))));

// --- ruido de valor con interpolación suave sobre una tabla fija (determinista) ---
const N = 256;
const tabla = new Float32Array(N * N);
(() => { let s = 1234567; for (let i = 0; i < tabla.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; tabla[i] = s / 4294967296; } })();

function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = xi & 255, y0 = (yi & 255) * N, x1 = (xi + 1) & 255, y1 = ((yi + 1) & 255) * N;
  const a = tabla[y0 + x0], b = tabla[y0 + x1], c = tabla[y1 + x0], d = tabla[y1 + x1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, octavas) {
  let suma = 0, amp = 0.5, total = 0;
  for (let i = 0; i < octavas; i++) { suma += amp * ruido(x, y); total += amp; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; amp *= 0.5; }
  return suma / total;
}
const paso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Rellena `datos` (RGBA, w×h) con la niebla en el instante p (0..1).
 *  aClaro = false → la niebla CUBRE la pantalla de arriba abajo (claro → oscuro)
 *  aClaro = true  → la niebla, que cubría todo, SE DISIPA de arriba abajo (oscuro → claro)
 * En p = 0 y p = 1 el resultado es plano (cubierto con el color oscuro del tema, o transparente): sin saltos al empezar ni al terminar.
 */
export function pintarNiebla(datos, w, h, p, aClaro) {
  const aspecto = w / h;
  const b = borde(p);
  const deriva = p * 2.2;                               // la textura se desplaza hacia abajo con el tiempo
  const uniforme = p <= 0 ? 0 : p >= 1 ? 1 : -1;        // -1: calcular con ruido
  let i = 0;
  for (let y = 0; y < h; y++) {
    const ny = y / h;
    const borde = (b - ny) / SUAVIDAD;
    for (let x = 0; x < w; x++, i += 4) {
      let a;
      let fino = 0.5;
      let volumen = 0.5;
      if (uniforme >= 0) a = uniforme;
      else {
        const nx = (x / w) * aspecto;
        const wx = fbm(nx * 1.1 + 3.1, ny * 1.1 - deriva * 0.6, 2) - 0.5;                      // deformación suave
        const grande = fbm(nx * 2.4 + wx * 0.9, ny * 2.0 - deriva + wx * 0.9, 4);              // masas de nube
        fino = fbm(nx * 6.0 + wx * 1.4, ny * 5.0 - deriva * 1.5, 3);                           // bordes algodonosos
        volumen = grande;
        a = paso(-0.1, 0.9, borde + (grande - 0.5) * TURBULENCIA + (fino - 0.5) * DETALLE);
      }
      const cob = aClaro ? 1 - a : a;                   // cobertura de la niebla en este punto
      const claridad = (1 - Math.pow(cob, 0.65)) * (0.55 + 0.45 * fino);   // las zonas finas son grises; las densas, del color del tema oscuro
      // volumen: las masas densas muestran ondulaciones tenues, que se apagan al cubrirse todo (el resultado final es plano)
      const bulto = (volumen - 0.5) * 46 * paso(0.3, 0.75, cob) * (1 - paso(0.9, 1, cob));
      datos[i] = OSCURO[0] + (NIEBLA[0] - OSCURO[0]) * claridad + bulto;
      datos[i + 1] = OSCURO[1] + (NIEBLA[1] - OSCURO[1]) * claridad + bulto * 0.92;
      datos[i + 2] = OSCURO[2] + (NIEBLA[2] - OSCURO[2]) * claridad + bulto * 0.85;
      datos[i + 3] = Math.round(cob * 255);
    }
  }
}
