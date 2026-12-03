/** Descarga un CSV (con BOM para que Excel respete las tildes). columnas = [[título, (fila) => valor], ...] */
export function descargarCsv(nombre, columnas, filas) {
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lineas = [columnas.map(([t]) => esc(t)).join(','), ...filas.map((f) => columnas.map(([, g]) => esc(g(f))).join(','))];
  const blob = new Blob(['\ufeff' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${nombre}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
