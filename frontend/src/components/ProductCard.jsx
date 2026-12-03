import { etiquetaTipo } from '../tipos.js';
import { Badge, Button } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cap, img, money, precioFinal } from '../lib.jsx';
import { useStore } from '../store.jsx';
import Icon from './Icons.jsx';

export function Precio({ p }) {
  return p.descuento > 0
    ? <><span className="price-new">{money(precioFinal(p))}</span><span className="price-old">{money(p.precio)}</span></>
    : <span className="price-new">{money(p.precio)}</span>;
}

export function EtiquetaProducto({ p }) {
  if (p.stock <= 0) return <Badge bg="secondary" className="product-badge">Agotado</Badge>;
  if (p.descuento > 0) return <Badge bg="danger" className="product-badge">-{p.descuento}%</Badge>;
  if (p.nuevo) return <Badge bg="warning" text="dark" className="product-badge">Nuevo</Badge>;
  if (p.destacado) return <Badge bg="dark" className="product-badge border border-warning">Destacado</Badge>;
  return null;
}

/** Botón de favorito: si no hay sesión, lleva a iniciar sesión. */
export function FavButton({ id, className = 'fav-btn', children }) {
  const { user, favs, toggleFav } = useStore();
  const nav = useNavigate();
  const loc = useLocation();
  const activo = favs.includes(Number(id));
  const click = (e) => {
    e.preventDefault();
    if (!user) return nav('/login', { state: { from: loc.pathname + loc.search } });
    toggleFav(id).catch((err) => alert(err.message));
  };
  return <button className={`${className} ${activo ? 'fav-active' : ''}`.trim()} onClick={click} aria-label="Favorito" aria-pressed={activo}>{children ? children(activo) : <Icon name="heart" filled={activo} />}</button>;
}

export default function ProductCard({ p }) {
  const { addToCart } = useStore();
  const nav = useNavigate();
  const añadir = () => {
    if (p.tallas.length) return nav(`/producto/${p.id}`);   // hay que elegir talla
    addToCart(p);
  };
  return (
    <article className="product-card d-flex flex-column">
      <Link to={`/producto/${p.id}`} className="product-img">
        <img src={img(p.imagen)} alt={p.nombre} loading="lazy" />
        <EtiquetaProducto p={p} />
        <FavButton id={p.id} />
      </Link>
      <div className="p-3 d-flex flex-column flex-grow-1">
        <h3 className="h6 mb-1">{p.nombre}</h3>
        <p className="small text-secondary mb-2">{etiquetaTipo(p.tipo)} · {cap(p.categoria)}</p>
        <div className="mb-3"><Precio p={p} /></div>
        <div className="d-flex gap-2 mt-auto">
          <Button as={Link} to={`/producto/${p.id}`} variant="outline-gold" size="sm" className="flex-fill">Ver detalles</Button>
          <Button variant="gold" size="sm" className="flex-fill" disabled={p.stock <= 0} onClick={añadir}>Añadir</Button>
        </div>
      </div>
    </article>
  );
}
