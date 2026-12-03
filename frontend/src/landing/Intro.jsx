import { useEffect, useState } from 'react';
import Logo from '../components/Logo.jsx';
import { useImage, useInView, useTypewriter } from './kit.jsx';

const PREGUNTA = '¿Buscas algo diferente?';

/**
 * Escenas de la intro. Cada una ocupa una pantalla completa y se desliza con el scroll.
 *  pos: mid | left | right | brand   ·   eyebrow: muestra la pregunta pequeña arriba
 *  foco: zona de la foto que se conserva al recortar (pantallas verticales o estrechas)
 *  texts con 2 elementos: cambia solo al segundo texto tras unos segundos.
 */
const ESCENAS = [
  { id: 'e1', img: 'intro1', pos: 'mid',   typed: PREGUNTA, rule: true, foco: '30% 50%' },
  { id: 'e2', img: 'intro2', pos: 'left',  eyebrow: true, texts: ['Tu estilo'], foco: '48% 45%' },
  { id: 'e3', img: 'intro3', pos: 'right', eyebrow: true, texts: ['Tus propias reglas'], foco: '32% 40%' },
  { id: 'e4', img: 'intro4', pos: 'left',  eyebrow: true, texts: ['Tu esencia', 'Encuéntralo aquí'], rule: true, foco: '68% 30%' },
  { id: 'e5', img: 'intro5', pos: 'brand', brand: true, foco: '50% 30%' },
];

/** La frase se escribe letra por letra. El texto restante se reserva (invisible) para que no salte de línea. */
function Escrito({ texto, activo }) {
  const n = useTypewriter(texto, { start: activo });
  const termino = n >= texto.length;
  return (
    <h1 className="vl-phrase vl-typed" aria-label={texto}>
      <span aria-hidden="true">
        {texto.slice(0, n)}
        <span className={`vl-caret ${termino ? 'is-idle' : ''}`} />
        <span className="vl-typed__rest">{texto.slice(n)}</span>
      </span>
    </h1>
  );
}

function Escena({ img, pos, rule, eyebrow, texts, typed, brand, foco }) {
  const fondo = useImage(img);
  const [ref, visto] = useInView(0.5);
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    if (!visto || !texts || texts.length < 2) return undefined;
    const t = setTimeout(() => setPaso(1), 2800);
    return () => clearTimeout(t);
  }, [visto, texts]);

  return (
    <section ref={ref} className={`vl-scene vl-scene--${pos} ${visto ? 'is-in' : ''}`}
             style={fondo ? { backgroundImage: `url(${fondo})`, backgroundPosition: foco } : undefined}>
      <div className={`vl-scene__text ${rule ? 'has-rule' : ''}`}>
        {eyebrow && <p className="vl-q vl-fade">{PREGUNTA}</p>}
        {typed && <Escrito texto={typed} activo={visto} />}
        {texts && <h2 key={paso} className="vl-phrase vl-fade">{texts[paso]}</h2>}
        {brand && (
          <>
            <p className="vl-phrase vl-phrase--sm vl-fade">Encuéntralo en</p>
            <div className="vl-fade" style={{ '--d': '450ms' }}><Logo size="xl" markBelow /></div>
          </>
        )}
      </div>
    </section>
  );
}

export default function Intro({ introRef }) {
  return <div ref={introRef} className="vl-intro">{ESCENAS.map((e) => <Escena key={e.id} {...e} />)}</div>;
}
