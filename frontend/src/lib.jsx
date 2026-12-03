import { useCallback, useEffect, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { api } from './api';

export const money = (n) => `S/ ${Number(n || 0).toFixed(2)}`;
export const precioFinal = (p) => (p.descuento > 0 ? p.precio * (1 - p.descuento / 100) : p.precio);
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
// Las imágenes del catálogo pueden ser rutas locales (Imagenes/x.jpg) o URLs (p. ej. Supabase Storage).
export const img = (src) => (!src ? '/Imagenes/Logo.png' : /^(https?:)?\/\//.test(src) ? src : '/' + src.replace(/^\//, ''));

/** GET con estado de carga/error. `reload()` vuelve a pedir los datos. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    api.get(path)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((e) => setState({ data: null, loading: false, error: e.message }));
  }, [path]);
  useEffect(load, [load]);
  return { ...state, reload: load };
}

/** Muestra spinner / error y, si todo va bien, renderiza los hijos. */
export function Async({ state, children }) {
  if (state.loading && !state.data) return <div className="text-center py-5"><Spinner variant="warning" /></div>;
  if (state.error) return <Alert variant="danger" className="m-3">No se pudo cargar: {state.error}</Alert>;
  return children(state.data);
}
