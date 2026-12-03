import { Button, Col, Container, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard.jsx';
import { Async, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';

export default function Favorites() {
  const { user, favs } = useStore();
  const productos = useApi('/productos');

  if (!user) return (
    <Container className="py-5 text-center"><h2>Tus favoritos</h2><p className="text-secondary">Inicia sesión para guardar tus prendas favoritas y verlas desde cualquier dispositivo.</p><Button as={Link} to="/login" state={{ from: '/favoritos' }} variant="gold">Iniciar sesión</Button></Container>
  );

  return (
    <Container className="py-5">
      <h2 className="mb-4">Tus favoritos</h2>
      <Async state={productos}>{(lista) => {
        const mios = lista.filter((p) => favs.includes(p.id));
        return mios.length
          ? <Row className="g-4">{mios.map((p) => <Col sm={6} lg={3} key={p.id}><ProductCard p={p} /></Col>)}</Row>
          : <div className="text-center py-5"><p className="text-secondary">Aún no tienes favoritos.</p><Button as={Link} to="/shop" variant="gold">Explorar la tienda</Button></div>;
      }}</Async>
    </Container>
  );
}
