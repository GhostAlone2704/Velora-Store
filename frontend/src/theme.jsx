import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CLARO, instanteDeAltura, pintarNiebla } from './fog.js';
import { reducedMotion } from './landing/kit.jsx';

/**
 * Modo claro / oscuro con niebla.
 *
 * La niebla (nubes dibujadas en un canvas) se mueve DETRÁS del contenido: no tapa el hero, las fotos ni los textos.
 * Al cambiar de modo, cada elemento de la página cambia de color justo cuando la niebla llega a su altura
 * (la página recibe el modo nuevo desde el primer instante, pero cada elemento tiene un retraso de transición
 * calculado a partir de su posición en pantalla).
 *
 *  · claro → oscuro: las nubes oscuras descienden y van cubriendo el fondo.
 *  · oscuro → claro: las nubes oscuras, que cubrían todo, se disipan descendiendo y dejan ver el fondo claro.
 */
// La tienda y el panel de administración recuerdan su modo por separado: la tienda abre en claro y el panel en oscuro (como su diseño).
const CLAVES = { tienda: 'velora-theme', admin: 'velora-theme-admin' };
const POR_DEFECTO = { tienda: 'light', admin: 'dark' };
const Ctx = createContext({ modo: 'light', alternar() {} });
export const useTheme = () => useContext(Ctx);

export const DURACION = 3000;        // ms que tarda la niebla en recorrer la pantalla
const COLA = 800;                    // ms extra para que terminen las últimas transiciones de color

const leerGuardado = (ambito) => { try { const v = localStorage.getItem(CLAVES[ambito]); return v === 'dark' || v === 'light' ? v : POR_DEFECTO[ambito]; } catch { return POR_DEFECTO[ambito]; } };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export function ThemeProvider({ children }) {
  const { pathname } = useLocation();
  const ambito = pathname.startsWith('/admin') || pathname.startsWith('/repartidor') ? 'admin' : 'tienda';
  const ambitoRef = useRef(ambito);
  ambitoRef.current = ambito;
  const [modo, setModo] = useState(() => leerGuardado(ambito));
  const modoRef = useRef(modo);
  const ocupado = useRef(false);
  const capa = useRef(null);
  const lienzo = useRef(null);

  const aplicar = useCallback((m) => {
    modoRef.current = m;
    setModo(m);
    document.documentElement.setAttribute('data-bs-theme', m);
    try { localStorage.setItem(CLAVES[ambitoRef.current], m); } catch { /* modo privado: no se guarda */ }
  }, []);

  // Al entrar o salir del panel se aplica el modo guardado de ese ámbito
  useEffect(() => {
    if (ocupado.current) return;
    const m = leerGuardado(ambito);
    modoRef.current = m;
    setModo(m);
    document.documentElement.setAttribute('data-bs-theme', m);
  }, [ambito]);

  const alternar = useCallback(async () => {
    if (ocupado.current) return;                           // ignora tirones mientras dura la animación
    ocupado.current = true;
    const hacia = modoRef.current === 'light' ? 'dark' : 'light';
    const aClaro = hacia === 'light';
    const ctx = lienzo.current?.getContext?.('2d') || null;

    if (!capa.current || reducedMotion()) { aplicar(hacia); ocupado.current = false; return; }

    const html = document.documentElement;
    const alto = window.innerHeight;

    // 1) lienzo de baja resolución (las nubes son suaves): se escala por CSS con desenfoque
    const factor = Math.max(6, Math.round(window.innerWidth / 200));
    const w = Math.ceil((window.innerWidth + 32) / factor);
    const h = Math.ceil((alto + 32) / factor);
    let img = null;
    if (ctx) {
      lienzo.current.width = w; lienzo.current.height = h;
      img = ctx.createImageData(w, h);
      pintarNiebla(img.data, w, h, 0, aClaro);             // primer cuadro = estado actual (sin saltos)
      ctx.putImageData(img, 0, 0);
    }
    capa.current.style.visibility = 'visible';
    html.classList.add('vwave');                           // el fondo de la página pasa a ser la niebla

    // 2) retraso de cada elemento según su altura en pantalla (primero se lee todo, luego se escribe: sin reflujos)
    const elementos = [...document.body.querySelectorAll('*')];
    const alturas = elementos.map((el) => { const r = el.getBoundingClientRect(); return (r.top + r.height / 2) / alto; });
    elementos.forEach((el, i) => {
      const y = Math.min(1.05, Math.max(-0.1, alturas[i]));
      el.style.setProperty('--wd', `${Math.round(instanteDeAltura(y) * DURACION)}ms`);
    });
    void document.body.offsetHeight;                       // fija el estado inicial antes de cambiar el tema
    aplicar(hacia);                                        // las transiciones de color empiezan, cada una con su retraso

    // 3) nubes descendiendo
    await new Promise((fin) => {
      const t0 = performance.now();
      const paso = (ahora) => {
        const p = Math.min(1, (ahora - t0) / DURACION);
        if (ctx) { pintarNiebla(img.data, w, h, p, aClaro); ctx.putImageData(img, 0, 0); }
        if (p < 1) requestAnimationFrame(paso); else fin();
      };
      requestAnimationFrame(paso);
    });
    await esperar(COLA);

    // 4) limpieza: el fondo real del tema nuevo coincide con el color final de la niebla
    html.classList.remove('vwave');
    capa.current.style.visibility = 'hidden';
    elementos.forEach((el) => { el.style.removeProperty('--wd'); if (!el.getAttribute('style')) el.removeAttribute('style'); });
    ocupado.current = false;
  }, [aplicar]);

  const valor = useMemo(() => ({ modo, alternar }), [modo, alternar]);
  return (
    <Ctx.Provider value={valor}>
      {children}
      <div ref={capa} className="vfog" aria-hidden="true">
        <div className="vfog__base" style={{ background: `rgb(${CLARO.join(',')})` }} />
        <canvas ref={lienzo} className="vfog__nube" />
      </div>
    </Ctx.Provider>
  );
}
