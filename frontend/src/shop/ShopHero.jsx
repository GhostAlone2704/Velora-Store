import { useEffect, useState } from 'react';
import Icon from '../components/Icons.jsx';
import { T } from '../content/ContentProvider.jsx';
import { reducedMotion, useImage } from '../landing/kit.jsx';

const TOTAL = 3;
const FOCOS = ['68% 8%', '72% 10%', '32% 12%'];   // zona de cada foto que no debe recortarse

/** Slider de 3 fotos con el título "Nuestra Colección", contador 01 / 03 y botones anterior / siguiente. */
export default function ShopHero() {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const fotos = [useImage('shop1'), useImage('shop2'), useImage('shop3')];

  useEffect(() => {
    if (pausa || reducedMotion()) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % TOTAL), 6500);
    return () => clearInterval(t);
  }, [pausa]);

  const ir = (d) => setI((x) => (x + d + TOTAL) % TOTAL);

  return (
    <section className="vc-hero" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} aria-roledescription="carrusel" aria-label="Colección destacada">
      {fotos.map((src, k) => (
        <div key={k} className={`vc-hero__slide ${k === i ? 'on' : ''}`} aria-hidden={k !== i}
             style={src ? { backgroundImage: `url(${src})`, backgroundPosition: FOCOS[k] } : undefined} />
      ))}
      <div className="vc-hero__shade" />
      <div className="vc-hero__text">
        <h1><T k="hero.titulo" /></h1>
        <p><T k="hero.subtitulo" /></p>
        <a href="#catalogo" className="vc-underlink"><T k="hero.enlace" /> <Icon name="arrow" /></a>
      </div>
      <div className="vc-hero__ctrl">
        <span aria-live="polite">{String(i + 1).padStart(2, '0')} / {String(TOTAL).padStart(2, '0')}</span>
        <button type="button" onClick={() => ir(-1)} aria-label="Foto anterior"><Icon name="chevL" /></button>
        <button type="button" onClick={() => ir(1)} aria-label="Foto siguiente"><Icon name="chevR" /></button>
      </div>
    </section>
  );
}
