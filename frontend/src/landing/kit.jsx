import { useEffect, useRef, useState } from 'react';
import { ASSETS } from './assets.js';

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** true cuando el elemento entró en pantalla (una sola vez). */
export function useInView(threshold = 0.25) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reducedMotion() || !('IntersectionObserver' in window)) { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, seen];
}

/**
 * Efecto máquina de escribir: devuelve cuántos caracteres mostrar.
 * Ritmo irregular (como una persona): variación aleatoria y pausa extra tras cada palabra.
 */
export function useTypewriter(text, { start = true, speed = 85, delay = 700 } = {}) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return undefined;
    if (reducedMotion()) { setN(text.length); return undefined; }
    let i = 0;
    let timer;
    const tick = () => {
      i += 1;
      setN(i);
      if (i < text.length) timer = setTimeout(tick, speed + Math.random() * 60 + (text[i - 1] === ' ' ? 90 : 0));
    };
    timer = setTimeout(tick, delay);
    return () => clearTimeout(timer);
  }, [text, start, speed, delay]);
  return n;
}

/** Resuelve la URL de una imagen: primero tu archivo, si no existe la de reemplazo. */
export function useImage(key) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let cancelado = false;
    const [propia, reemplazo] = ASSETS[key];
    const prueba = (url) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = url; });
    prueba(propia).then((existe) => { if (!cancelado) setSrc(existe ? propia : reemplazo); });
    return () => { cancelado = true; };
  }, [key]);
  return src;
}

/** Aparece con fade + desenfoque al entrar en pantalla. `delay` en ms para escalonar. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const [ref, seen] = useInView();
  return (
    <Tag ref={ref} className={`vl-reveal ${seen ? 'is-in' : ''} ${className}`.trim()} style={{ '--d': `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}
