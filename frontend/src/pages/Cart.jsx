import { Button, Col, Container, Row, Table } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { img, money } from '../lib.jsx';
import { useStore } from '../store.jsx';
import Icon from '../components/Icons.jsx';

export default function Cart() {
  const { cart, setQty, removeFromCart, subtotal } = useStore();
  const nav = useNavigate();

  if (!cart.length) return (
    <Container className="py-5 text-center"><h2>Tu carrito está vacío</h2><p className="text-secondary">Explora la colección y encuentra tu próximo look.</p><Button as={Link} to="/shop" variant="gold">Ir a la tienda</Button></Container>
  );

  return (
    <Container className="py-5">
      <h2 className="mb-4">Tu carrito</h2>
      <Row className="g-4">
        <Col lg={8}>
          <Table responsive className="align-middle">
            <tbody>
              {cart.map((x, i) => (
                <tr key={`${x.id}-${x.talla}`}>
                  <td style={{ width: 90 }}><img src={img(x.imagen)} alt={x.nombre} className="cart-img" /></td>
                  <td><Link to={`/producto/${x.id}`}>{x.nombre}</Link>{x.talla && <div className="small text-secondary">Talla {x.talla}</div>}<div className="small">{money(x.precio)}</div></td>
                  <td>
                    <div className="btn-group btn-group-sm">
                      <Button variant="outline-light" onClick={() => setQty(i, x.cantidad - 1)}>−</Button>
                      <span className="btn btn-outline-light disabled">{x.cantidad}</span>
                      <Button variant="outline-light" onClick={() => setQty(i, x.cantidad + 1)}>+</Button>
                    </div>
                  </td>
                  <td className="text-end">{money(x.precio * x.cantidad)}</td>
                  <td className="text-end"><Button variant="link" className="text-danger p-0" onClick={() => removeFromCart(i)} aria-label="Quitar"><Icon name="x" /></Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Col>
        <Col lg={4}>
          <div className="stat-card">
            <h5>Resumen</h5>
            <div className="d-flex justify-content-between my-3"><span>Subtotal</span><strong className="text-gold">{money(subtotal)}</strong></div>
            <p className="small text-secondary">El envío se calcula en el siguiente paso según tu departamento.</p>
            <Button variant="gold" className="w-100" onClick={() => nav('/checkout')}>Finalizar compra</Button>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
