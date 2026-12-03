import { Link } from 'react-router-dom';
import { EtiquetaProducto, FavButton } from '../components/ProductCard.jsx';
import { img, money, precioFinal } from '../lib.jsx';
import { colorHex } from './colors.js';

/** Tarjeta del catálogo: foto, corazón, nombre, precio y muestra de color. Todo el producto abre su detalle. */
export default function CatalogCard({ p }) {
  const destino = `/producto/${p.id}`;
  return (
    <article className="vc-card">
      <div className="vc-card__media">
        <Link to={destino} className="vc-card__img" tabIndex={-1} aria-hidden="true">
          <img src={img(p.imagen)} alt="" loading="lazy" />
        </Link>
        <EtiquetaProducto p={p} />
        <FavButton id={p.id} className="vc-fav" />
      </div>
      <Link to={destino} className="vc-card__name">{p.nombre}</Link>
      <p className="vc-card__price">
        {money(precioFinal(p))}{p.descuento > 0 && <s>{money(p.precio)}</s>}
      </p>
      {p.colorPrincipal && <span className="vc-dot" style={{ background: colorHex(p.colorPrincipal) }} title={p.colorPrincipal} />}
    </article>
  );
}
