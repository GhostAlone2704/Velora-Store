import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-bootstrap';
import { api } from '../api.js';
import Icon from '../components/Icons.jsx';
import { ModoEdicion, useContenido } from '../content/ContentProvider.jsx';
import { TEXTOS } from '../content/textos.js';
import { useApi } from '../lib.jsx';
import Shop from '../pages/Shop.jsx';

const ANCHO_BASE = 1180;   // ancho de escritorio con el que se dibuja el catálogo cuando se muestra a mitad de pantalla
const ESTADOS = { inactivo: 'Los cambios se guardan solos', pendiente: 'Escribiendo…', guardando: 'Guardando…', guardado: 'Guardado · los clientes ya lo ven', error: 'No se pudo guardar' };

/** Dibuja su contenido con el ancho de escritorio y lo reduce para que quepa (así los filtros no desaparecen en media pantalla). */
function Escalado({ alto, children }) {
  const caja = useRef(null);
  const dentro = useRef(null);
  const [m, setM] = useState({ k: 1, h: null });
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => { const k = Math.min(1, caja.current.clientWidth / ANCHO_BASE); setM({ k, h: dentro.current.offsetHeight * k }); };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(caja.current); ro.observe(dentro.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={caja} className="ce-escala" style={{ height: alto ?? m.h ?? undefined }}>
      <div ref={dentro} style={{ width: ANCHO_BASE, transform: `scale(${m.k})`, transformOrigin: '0 0' }}>
        {typeof children === 'function' ? children(m.k) : children}
      </div>
    </div>
  );
}

/** Estado del guardado, campo que se está editando y botón para devolverlo a su texto original. */
function Barra() {
  const c = useContenido();
  const meta = c.enfocado ? TEXTOS[c.enfocado] : null;
  const restablecer = () => {
    c.restablecer(c.enfocado);
    const el = document.querySelector(`[data-clave="${c.enfocado}"]`);
    if (el) el.textContent = meta.def;
  };
  return (
    <div className="ce-barra" role="status">
      <span className={`ce-estado ce-estado--${c.estado}`}>{ESTADOS[c.estado]}{c.estado === 'error' && `: ${c.error}`}</span>
      {c.estado === 'error' && <button type="button" className="ce-btn" onClick={c.vaciar}>Reintentar</button>}
      <span className="ce-campo">{meta ? <>Editando: <strong>{meta.et}</strong></> : 'Haz clic en cualquier texto del catálogo para editarlo'}</span>
      {meta && <button type="button" className="ce-btn" disabled={!c.personalizado(c.enfocado)} onMouseDown={(e) => e.preventDefault()} onClick={restablecer}>Restablecer este texto</button>}
    </div>
  );
}

const CAMPOS = [['nombreTienda', 'Nombre de la tienda'], ['whatsapp', 'WhatsApp (+51 999 999 999)'], ['instagram', 'URL de Instagram'], ['facebook', 'URL de Facebook']];

/** Datos que aparecen en el pie de página de la tienda. */
function DatosTienda() {
  const r = useApi('/config-tienda');
  const [v, setV] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { if (r.data && !v) setV({ nombreTienda: '', whatsapp: '', instagram: '', facebook: '', ...r.data }); }, [r.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const guardar = async (e) => {
    e.preventDefault();
    try { await api.put('/admin/config-tienda', v); setMsg({ v: 'success', t: 'Datos guardados.' }); } catch (err) { setMsg({ v: 'danger', t: err.message }); }
  };
  if (!v) return null;
  return (
    <form className="va-card ce-datos" onSubmit={guardar}>
      <div className="va-card__head"><div className="va-card__tit"><Icon name="tag" /><div><h2>Datos de la tienda</h2><p>Se muestran en el pie de página de la tienda.</p></div></div></div>
      <div className="ce-datos__campos">
        {CAMPOS.map(([k, etiqueta]) => (
          <label key={k}><span>{etiqueta}</span><input value={v[k]} onChange={(e) => setV((s) => ({ ...s, [k]: e.target.value }))} /></label>
        ))}
      </div>
      {msg && <Alert variant={msg.v} dismissible onClose={() => setMsg(null)} className="py-2 mt-3 mb-0">{msg.t}</Alert>}
      <button type="submit" className="ce-btn ce-btn--primario">Guardar datos</button>
    </form>
  );
}

/**
 * Contenido = el catálogo del cliente en modo edición. Cada texto se edita en línea y el cambio se ve
 * al instante en la vista del cliente (en otra pestaña, o al lado con el interruptor de "vista en paralelo").
 */
export default function Content() {
  const c = useContenido();
  const [paralelo, setParalelo] = useState(false);
  const [altoVista] = useState(() => Math.round(window.innerHeight * 0.72));
  useEffect(() => () => { c.vaciar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- al salir, guarda lo pendiente

  // En el editor los enlaces y botones no hacen nada (solo se edita texto): así no se navega por error
  const bloquear = (e) => { if (e.target.closest('.ce-editable')) { e.preventDefault(); e.stopPropagation(); } };
  const catalogo = (
    <div className="ce-stage" onClickCapture={bloquear}>
      <ModoEdicion value><Shop /></ModoEdicion>
    </div>
  );

  return (
    <>
      <div className="va-head">
        <div><h1>Contenido</h1><p>Edita la vista del catálogo: haz clic en cualquier texto para cambiarlo.</p></div>
        <div className="ce-acciones">
          <button type="button" className="ce-btn" aria-pressed={paralelo} onClick={() => setParalelo((p) => !p)}><Icon name="image" /> {paralelo ? 'Ocultar vista del cliente' : 'Ver vista del cliente al lado'}</button>
          <a className="ce-btn" href="/shop" target="_blank" rel="noopener noreferrer">Abrir en otra pestaña <Icon name="arrow" /></a>
          <button type="button" className="ce-btn ce-btn--peligro" onClick={() => { if (window.confirm('¿Restablecer TODOS los textos del catálogo a su valor original?')) c.restablecerTodo(); }}>Restablecer todo</button>
        </div>
      </div>

      <Barra />

      <div className={`ce-area ${paralelo ? 'ce-area--split' : ''}`}>
        <div className="ce-panel">
          {paralelo && <p className="ce-rotulo">Editor</p>}
          {paralelo ? <Escalado>{catalogo}</Escalado> : catalogo}
        </div>
        {paralelo && (
          <div className="ce-panel">
            <p className="ce-rotulo">Vista del cliente · en vivo</p>
            <div className="ce-vista">
              <Escalado alto={altoVista}>{(k) => <iframe title="Vista del cliente" src="/shop" style={{ width: ANCHO_BASE, height: altoVista / k, border: 0, display: 'block' }} />}</Escalado>
            </div>
          </div>
        )}
      </div>

      <DatosTienda />
    </>
  );
}
