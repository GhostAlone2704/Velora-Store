import { Modal } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import { cap } from '../lib.jsx';
import { BRAND, LOOKS } from './assets.js';
import { useImage } from './kit.jsx';

const VALORES = [
  ['Calidad', 'Telas y acabados pensados para durar.'],
  ['Diseño', 'Cortes atemporales con carácter propio.'],
  ['Cercanía', 'Te acompañamos antes y después de tu compra.'],
];

const Cerrar = ({ onHide }) => (
  <button type="button" className="vl-modal__close" onClick={onHide} aria-label="Cerrar"><Icon name="x" /></button>
);

const propsModal = (show, onHide, titulo) => ({
  show, onHide, size: 'xl', centered: true, scrollable: true,
  dialogClassName: 'vl-modal', contentClassName: 'vl-modal__content', backdropClassName: 'vl-backdrop',
  'aria-labelledby': titulo,
});

function Foto({ item }) {
  const src = useImage(item.img);
  return (
    <figure className="vl-lookcard">
      <div className="vl-lookcard__img">{src && <img src={src} alt={`${item.titulo}: ${item.detalle}`} loading="lazy" style={{ objectPosition: item.foco }} />}</div>
      <figcaption><strong>{item.titulo}</strong><span>{item.detalle}</span></figcaption>
    </figure>
  );
}

/** Galería rápida de looks (se abre desde "Explorar lookbook"). */
export function LookbookModal({ show, onHide }) {
  return (
    <Modal {...propsModal(show, onHide, 'vl-look-titulo')}>
      <Cerrar onHide={onHide} />
      <Modal.Body>
        <p className="vl-q">Lookbook</p>
        <h2 id="vl-look-titulo" className="vl-modal__h">The art of dressing.</h2>
        <p className="vl-modal__lead">Inspiración, estilo y actitud en una sola edición.</p>
        <div className="vl-gallery">{LOOKS.map((l) => <Foto key={l.img} item={l} />)}</div>
        <div className="vl-modal__cta"><Link to="/shop" className="vl-link">Ver la colección <Icon name="arrow" /></Link></div>
      </Modal.Body>
    </Modal>
  );
}

/** Historia de la marca (se abre desde "Conoce nuestra historia"). Los textos son de ejemplo: edítalos. */
export function StoryModal({ show, onHide }) {
  const foto = useImage('about');
  const marca = cap(BRAND.nombre.toLowerCase());
  return (
    <Modal {...propsModal(show, onHide, 'vl-story-titulo')}>
      <Cerrar onHide={onHide} />
      <Modal.Body>
        <div className="vl-story">
          <div className="vl-story__img" style={foto ? { backgroundImage: `url(${foto})` } : undefined} role="img" aria-label="Taller de sastrería" />
          <div className="vl-story__text">
            <p className="vl-q">Sobre nosotros</p>
            <h2 id="vl-story-titulo" className="vl-modal__h">Our story.</h2>
            <p>{marca} nace de una idea simple: vestirse bien no debería ser complicado ni exclusivo.</p>
            <p>Elegimos cada prenda por su corte, su tejido y su capacidad de durar más que una temporada.</p>
            <p>Diseñamos para quienes entienden que el estilo es una forma de expresar quiénes son.</p>
            <ul className="vl-values">{VALORES.map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}</ul>
            <Link to="/shop" className="vl-btn vl-btn--dark">Explorar colección <Icon name="arrow" /></Link>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  );
}
