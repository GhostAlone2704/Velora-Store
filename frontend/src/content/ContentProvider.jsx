import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { TEXTOS } from './textos.js';

/**
 * Contenido editable del catálogo.
 *
 *  · Lectura: los textos guardados (página "tienda" en Supabase) reemplazan a los originales de textos.js.
 *    Mientras el catálogo está abierto se vuelve a consultar cada `intervalo` ms (y al volver a la pestaña).
 *  · Edición (solo administrador): cada tecla se refleja al instante en la propia pantalla y en cualquier otra
 *    pestaña del mismo navegador (BroadcastChannel); el guardado en la base de datos es automático (0,7 s después).
 */
const PAGINA = 'tienda';
const Ctx = createContext(null);
const EditCtx = createContext(false);
export const ModoEdicion = EditCtx.Provider;
export const useEditando = () => useContext(EditCtx);
export const useContenido = () => useContext(Ctx);

export const interpolar = (texto, vars) => (vars ? texto.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : texto);
const iguales = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };

export function ContentProvider({ children, intervalo = 8000 }) {
  const [textos, setTextos] = useState({});
  const [estado, setEstado] = useState('inactivo');   // inactivo | pendiente | guardando | guardado | error
  const [error, setError] = useState('');
  const [enfocado, setEnfocado] = useState(null);
  const [activos, setActivos] = useState(0);          // cuántas pantallas usan el contenido (el sondeo solo corre si hay alguna)
  const pendientes = useRef(new Map());
  const guardando = useRef(false);
  const temporizador = useRef(0);
  const canal = useRef(null);

  // ---- otras pestañas del mismo navegador: cambios al instante
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const c = new BroadcastChannel('velora-contenido');
    canal.current = c;
    c.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.todo) setTextos({});
      else if (m.clave) setTextos((t) => { const n = { ...t }; if (m.valor === null) delete n[m.clave]; else n[m.clave] = m.valor; return n; });
    };
    return () => { c.close(); canal.current = null; };
  }, []);

  // ---- lectura periódica del servidor
  const cargar = useCallback(async () => {
    if (guardando.current || pendientes.current.size) return;      // no pisar lo que se está escribiendo
    try {
      const d = await api.get('/contenido');
      if (guardando.current || pendientes.current.size) return;
      const srv = d?.[PAGINA] || {};
      setTextos((t) => (iguales(t, srv) ? t : { ...srv }));
    } catch { /* sin conexión: se conserva lo que hay */ }
  }, []);

  useEffect(() => {
    if (!activos) return undefined;
    cargar();
    const id = setInterval(() => { if (document.visibilityState !== 'hidden') cargar(); }, intervalo);
    const alVolver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
  }, [activos, intervalo, cargar]);

  const suscribir = useCallback(() => { setActivos((n) => n + 1); return () => setActivos((n) => n - 1); }, []);

  // ---- guardado automático
  const vaciar = useCallback(async () => {
    clearTimeout(temporizador.current);
    if (!pendientes.current.size || guardando.current) return;
    const lote = [...pendientes.current].map(([clave, valor]) => ({ pagina: PAGINA, clave, valor }));
    pendientes.current.clear();
    guardando.current = true;
    setEstado('guardando');
    let fallo = false;
    try { await api.put('/admin/contenido', lote); setError(''); setEstado(pendientes.current.size ? 'pendiente' : 'guardado'); }
    catch (e) { fallo = true; lote.forEach((l) => { if (!pendientes.current.has(l.clave)) pendientes.current.set(l.clave, l.valor); }); setEstado('error'); setError(e.message); }
    finally {
      guardando.current = false;
      if (!fallo && pendientes.current.size) temporizador.current = setTimeout(vaciar, 300);   // se escribió algo durante el guardado
    }
  }, []);

  const editar = useCallback((clave, valor) => {
    setTextos((t) => ({ ...t, [clave]: valor }));
    pendientes.current.set(clave, valor);
    canal.current?.postMessage({ clave, valor });
    setEstado('pendiente');
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(vaciar, 700);
  }, [vaciar]);

  const restablecer = useCallback(async (clave) => {
    pendientes.current.delete(clave);
    setTextos((t) => { const n = { ...t }; delete n[clave]; return n; });
    canal.current?.postMessage({ clave, valor: null });
    try { await api.del(`/admin/contenido?pagina=${PAGINA}&clave=${encodeURIComponent(clave)}`); }
    catch (e) { setEstado('error'); setError(e.message); }
  }, []);

  const restablecerTodo = useCallback(async () => {
    pendientes.current.clear();
    setTextos({});
    canal.current?.postMessage({ todo: true });
    try { await api.del(`/admin/contenido?pagina=${PAGINA}`); setEstado('guardado'); }
    catch (e) { setEstado('error'); setError(e.message); }
  }, []);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  const valor = useMemo(() => ({
    textos, estado, error, enfocado, enfocar: setEnfocado, suscribir, editar, restablecer, restablecerTodo, vaciar,
    t: (k) => textos[k] ?? TEXTOS[k]?.def ?? k,
    personalizado: (k) => k in textos,
  }), [textos, estado, error, enfocado, suscribir, editar, restablecer, restablecerTodo, vaciar]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

/** Las pantallas que muestran contenido editable llaman a esto para que se mantenga al día. */
export function useContenidoActivo() {
  const { suscribir } = useContenido();
  useEffect(() => suscribir(), [suscribir]);
}

function Editable({ k, Tag, className, ...resto }) {
  const c = useContenido();
  const ref = useRef(null);
  const meta = TEXTOS[k];
  const texto = c.textos[k] ?? meta.def;

  // Se escribe en el DOM solo cuando el texto cambia desde fuera: así el cursor no salta mientras se teclea
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el && el.textContent !== texto) el.textContent = texto;
  }, [texto]);

  const alSalir = (e) => {
    const el = e.currentTarget;
    const v = el.textContent.trim();
    c.enfocar(null);
    if (!v) { if (c.personalizado(k)) c.restablecer(k); el.textContent = meta.def; }       // texto vacío = volver al original
    else if (v !== el.textContent) { el.textContent = v; c.editar(k, v); }
  };

  return (
    <Tag ref={ref} {...resto}
         className={`ce-editable ${c.personalizado(k) ? 'is-custom' : ''} ${className || ''}`.trim()}
         contentEditable suppressContentEditableWarning spellCheck={false} role="textbox" aria-label={meta.et}
         data-ph={meta.def} data-clave={k}
         onInput={(e) => c.editar(k, e.currentTarget.textContent)}
         onFocus={() => c.enfocar(k)} onBlur={alSalir}
         onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
         onPaste={(e) => { e.preventDefault(); document.execCommand?.('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); }} />
  );
}

/** <button> normal en la tienda; en el editor un bloque (Firefox no deja escribir dentro de un <button>). */
export function Boton({ children, ...props }) {
  return useEditando() ? <div className={props.className}>{children}</div> : <button type="button" {...props}>{children}</button>;
}

/**
 * Un texto del catálogo. En la tienda es texto normal (con {variables} ya rellenadas);
 * en el editor de Contenido es un campo editable en línea.
 */
export function T({ k, vars, as: Tag = 'span', className }) {
  const c = useContenido();
  const editando = useEditando();
  if (editando) return <Editable k={k} Tag={Tag} className={className} />;
  return <>{interpolar(c.t(k), vars)}</>;
}
