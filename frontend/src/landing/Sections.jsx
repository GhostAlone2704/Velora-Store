import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import { cap, img, money, precioFinal, useApi } from '../lib.jsx';
import { BRAND } from './assets.js';
import { Reveal, useImage } from './kit.jsx';
import { LookbookModal, StoryModal } from './Modals.jsx';

const fondo = (url, foco) => (url ? { backgroundImage: `url(${url})`, backgroundPosition: foco } : undefined);
export function Hero() {
  const bg = useImage('hero');
  return (
    <section className="vl-hero" style={fondo(bg, '72% 8%')}>
      <div className="vl-hero__text">
        <Reveal as="h1">STYLE<br />BEYOND<br />TIME.</Reveal>
        <Reveal as="p" delay={250}>Descubre una nueva forma de expresar tu estilo.</Reveal>
        <Reveal delay={450}><Link to="/shop" className="vl-btn">Explorar colección <Icon name="arrow" /></Link></Reveal>
      </div>
    </section>
  );
}

const COLECCIONES = [
  { id: 'women', titulo: 'Women', to: '/shop?categoria=mujer', foco: '32% 35%' },
  { id: 'men', titulo: 'Men', to: '/shop?categoria=hombre', foco: '68% 30%' },
  { id: 'accessories', titulo: 'Accessories', to: '/shop?categoria=accesorios' },
];

/** Al pasar el mouse por una tarjeta, el fondo de la sección se oscurece y muestra esa foto desenfocada. */
export function Collections() {
  const [activa, setActiva] = useState(null);
  const fotos = { women: useImage('women'), men: useImage('men'), accessories: useImage('accessories') };
  return (
    <section className={`vl-collections ${activa ? 'is-dark' : ''}`} id="colecciones">
      <div className="vl-collections__bg" aria-hidden="true">
        {COLECCIONES.map((c) => <div key={c.id} className={`vl-collections__img ${activa === c.id ? 'on' : ''}`} style={fondo(fotos[c.id])} />)}
      </div>
      <Reveal className="vl-eyebrow-line"><span>Colecciones</span></Reveal>
      <Reveal as="h2" className="vl-h2" delay={120}>Explore your style</Reveal>
      <hr className="vl-hr" />
      <div className="vl-cards">
        {COLECCIONES.map((c, i) => (
          <Reveal key={c.id} delay={i * 130}>
            <Link to={c.to} className="vl-card"
                  onMouseEnter={() => setActiva(c.id)} onMouseLeave={() => setActiva(null)}
                  onFocus={() => setActiva(c.id)} onBlur={() => setActiva(null)}>
              {fotos[c.id] && <img src={fotos[c.id]} alt="" loading="lazy" style={{ objectPosition: c.foco }} />}
              <span className="vl-card__t">{c.titulo}</span>
              <span className="vl-card__l">Descubrir colección <Icon name="arrow" /></span>
            </Link>
          </Reveal>
        ))}
      </div>
      <hr className="vl-hr" />
    </section>
  );
}

/** Carrusel con los productos reales de la base de datos (destacados del admin, o todos si no hay). */
export function Curated() {
  const productos = useApi('/productos');
  const contenido = useApi('/contenido');
  const pista = useRef(null);
  const lista = productos.data || [];
  // Primero los productos marcados como "Destacado" en el panel; si no hay ninguno, la lista antigua de ids; si tampoco, todos.
  const marcados = lista.filter((p) => p.destacado);
  const ids = (contenido.data?.inicio?.destacados || []).map(String);
  const items = (marcados.length ? marcados : ids.length ? ids.map((id) => lista.find((p) => String(p.id) === id)).filter(Boolean) : lista).slice(0, 10);
  const mover = (dir) => pista.current?.scrollBy({ left: dir * pista.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <section className="vl-curated">
      <Reveal className="vl-eyebrow-line"><span>Selección destacada</span></Reveal>
      <Reveal as="h2" className="vl-h2" delay={120}>Curated for you</Reveal>
      {items.length === 0 ? <p className="vl-muted vl-center">{productos.loading ? 'Cargando…' : 'Pronto tendremos nuevas piezas.'}</p> : (
        <>
          <div className="vl-track" ref={pista}>
            {items.map((p, i) => (
              <Reveal key={p.id} delay={i * 90} className="vl-prod">
                <Link to={`/producto/${p.id}`}>
                  <div className="vl-prod__img"><img src={img(p.imagen)} alt={p.nombre} loading="lazy" /></div>
                  <p className="vl-prod__name">{p.nombre}</p>
                  <p className="vl-prod__price">{money(precioFinal(p))}{p.descuento > 0 && <s>{money(p.precio)}</s>}</p>
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="vl-arrows">
            <button type="button" onClick={() => mover(-1)} aria-label="Anterior"><Icon name="chevL" /></button>
            <button type="button" onClick={() => mover(1)} aria-label="Siguiente"><Icon name="chevR" /></button>
          </div>
        </>
      )}
    </section>
  );
}

export function Lookbook() {
  const bg = useImage('lookbook');
  const [abierto, setAbierto] = useState(false);
  return (
    <section className="vl-look" id="lookbook" style={fondo(bg, '50% 10%')}>
      <div className="vl-look__text">
        <Reveal as="p" className="vl-q">Lookbook</Reveal>
        <Reveal as="h2" delay={150}>THE ART<br />OF DRESSING.</Reveal>
        <Reveal as="p" delay={300}>Inspiración, estilo y actitud en una sola edición.</Reveal>
        <Reveal delay={450}><button type="button" className="vl-link" onClick={() => setAbierto(true)}>Explorar lookbook <Icon name="arrow" /></button></Reveal>
      </div>
      <LookbookModal show={abierto} onHide={() => setAbierto(false)} />
    </section>
  );
}

export function About() {
  const bg = useImage('about');
  const [abierto, setAbierto] = useState(false);
  return (
    <section className="vl-about" id="nosotros">
      <div className="vl-about__img" style={fondo(bg)} role="img" aria-label="Sastre ajustando un traje sobre un maniquí" />
      <div className="vl-about__text">
        <Reveal className="vl-eyebrow-line vl-eyebrow-line--end"><span>Sobre nosotros</span></Reveal>
        <Reveal as="h2" delay={120}>MORE THAN<br />WHAT YOU WEAR.</Reveal>
        <Reveal as="p" delay={240}>En {cap(BRAND.nombre.toLowerCase())} creemos que la moda va más allá de la ropa.</Reveal>
        <Reveal as="p" delay={340}>Es una forma de expresar quién eres.</Reveal>
        <Reveal delay={460}><button type="button" className="vl-link" onClick={() => setAbierto(true)}>Conoce nuestra historia <Icon name="arrow" /></button></Reveal>
      </div>
      <StoryModal show={abierto} onHide={() => setAbierto(false)} />
    </section>
  );
}
