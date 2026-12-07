import { etiquetaTipo } from '../tipos.js';
import { useMemo, useState } from 'react';
import { Accordion, Alert, Button, Col, Container, Row } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import ProductCard, { EtiquetaProducto, FavButton, Precio } from '../components/ProductCard.jsx';
import { Async, cap, img, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';
import Icon from '../components/Icons.jsx';

function Detalle({ p, todos }) {
  const { addToCart } = useStore();
  const galeria = p.galeria.length ? p.galeria : [p.imagen];
  const [foto, setFoto] = useState(galeria[0]);
  const [talla, setTalla] = useState(null);
  const [cant, setCant] = useState(1);
  const [aviso, setAviso] = useState(null);
  const relacionados = useMemo(() => todos.filter((x) => x.id !== p.id).slice(0, 4), [todos, p.id]);
  const agotado = p.stock <= 0;
  const stockTalla = (t) => p.stockTallas?.[t] ?? 0;
  const disponible = talla ? stockTalla(talla) : p.stock;        // unidades que se pueden pedir ahora
  const elegir = (t) => { setTalla(t); setCant((c) => Math.max(1, Math.min(c, stockTalla(t)))); };

  const añadir = () => {
    if (p.tallas.length && !talla) return setAviso({ v: 'warning', t: 'Selecciona una talla para continuar' });
    addToCart(p, cant, talla);
    setAviso({ v: 'success', t: 'Producto agregado al carrito' });
  };

  return (
    <Container className="py-5">
      <nav className="small text-secondary mb-4"><Link to="/shop">Shop</Link> / <Link to={`/shop?categoria=${p.categoria}`}>{cap(p.categoria)}</Link> / {p.nombre}</nav>
      <Row className="g-5">
        <Col md={6}>
          <div className="main-image position-relative"><img src={img(foto)} alt={p.nombre} /><EtiquetaProducto p={p} /></div>
          <div className="d-flex gap-2 mt-3 flex-wrap">
            {galeria.map((g, i) => <button key={g} className={`thumb ${g === foto ? 'active' : ''}`} onClick={() => setFoto(g)}><img src={img(g)} alt={`${p.nombre} ${i + 1}`} /></button>)}
          </div>
        </Col>
        <Col md={6}>
          <p className="text-gold text-uppercase small mb-1">{etiquetaTipo(p.tipo)} · {cap(p.categoria)}</p>
          <h1 className="h2">{p.nombre}</h1>
          <p className="fs-4"><Precio p={p} /></p>
          <p className="text-secondary">{p.descripcion || 'Diseño exclusivo Velora.'}</p>

          {p.colorPrincipal && <p className="mb-3"><span className="text-secondary">Color:</span> {p.colorPrincipal}</p>}
          <h6>Talla</h6>
          <div className="d-flex gap-2 mb-4 flex-wrap">
            {p.tallas.length
              ? p.tallas.map((t) => <Button key={t} size="sm" className="size-pill" variant={talla === t ? 'gold' : 'outline-light'} disabled={stockTalla(t) <= 0} title={stockTalla(t) <= 0 ? 'Talla agotada' : undefined} style={stockTalla(t) <= 0 ? { textDecoration: 'line-through', opacity: 0.45 } : undefined} onClick={() => elegir(t)}>{t}</Button>)
              : <span className="text-secondary">Próximamente en nuevas tallas.</span>}
          </div>

          <div className="d-flex align-items-center gap-3 mb-3 flex-wrap">
            <div className="btn-group">
              <Button variant="outline-light" onClick={() => setCant((c) => Math.max(1, c - 1))}>−</Button>
              <span className="btn btn-outline-light disabled" style={{ minWidth: 48 }}>{cant}</span>
              <Button variant="outline-light" onClick={() => setCant((c) => Math.min(Math.min(20, disponible || 1), c + 1))}>+</Button>
            </div>
            <Button variant="gold" disabled={agotado} onClick={añadir}>{agotado ? 'Agotado' : 'Añadir al carrito'}</Button>
            <FavButton id={p.id} className="btn btn-outline-light">{(a) => <><Icon name="heart" filled={a} className="me-2" />{a ? 'En favoritos' : 'Favorito'}</>}</FavButton>
          </div>
          {!agotado && disponible > 0 && disponible <= 5 && <p className="small text-warning">¡{talla ? `Quedan ${disponible} de la talla ${talla}` : `Últimas ${disponible} unidades`}!</p>}
          {aviso && <Alert variant={aviso.v} dismissible onClose={() => setAviso(null)} className="py-2">{aviso.t}</Alert>}

          <Accordion flush className="mt-4">
            {[['Material', p.material], ['Diseño', p.diseno], ['Cuidados', p.cuidados]].map(([t, v], i) => (
              <Accordion.Item eventKey={String(i)} key={t}><Accordion.Header>{t}</Accordion.Header><Accordion.Body>{v || 'Información no disponible.'}</Accordion.Body></Accordion.Item>
            ))}
          </Accordion>
        </Col>
      </Row>

      <h3 className="mt-5 mb-4">También te puede gustar</h3>
      {relacionados.length
        ? <Row className="g-4">{relacionados.map((r) => <Col sm={6} lg={3} key={r.id}><ProductCard p={r} /></Col>)}</Row>
        : <p className="text-secondary">Muy pronto más productos para complementar tu estilo.</p>}
    </Container>
  );
}

export default function Product() {
  const { id } = useParams();
  const uno = useApi(`/productos/${id}`);
  const todos = useApi('/productos');
  if (uno.error) return <Container className="py-5 text-center"><h2>Producto no disponible</h2><p className="text-secondary">El producto que buscas no existe o fue eliminado.</p><Button as={Link} to="/shop" variant="gold">Volver a la tienda</Button></Container>;
  return <Async state={uno}>{(p) => <Detalle key={p.id} p={p} todos={todos.data || []} />}</Async>;
}
