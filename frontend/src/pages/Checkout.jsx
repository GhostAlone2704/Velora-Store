import { useState } from 'react';
import { Alert, Button, Col, Container, Form, Row } from 'react-bootstrap';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { img, money, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';

const soloDigitos = (v, max) => v.replace(/\D/g, '').slice(0, max);

export default function Checkout() {
  const { cart, subtotal, clearCart, user } = useStore();
  const envios = useApi('/envios');
  const [f, setF] = useState({ nombre: user ? `${user.nombre} ${user.apellido}`.trim() : '', telefono: user?.telefono || '', direccion: '', referencia: '', departamento: '', documento: '', metodo: '', numero: '', titular: '', vence: '', cvv: '', yape: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const nav = useNavigate();
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  if (!user) return <Navigate to="/login" state={{ from: '/checkout' }} replace />;   // comprar exige cuenta
  if (!cart.length) return <Navigate to="/carrito" replace />;

  const envio = f.departamento ? Number(envios.data?.[f.departamento] ?? 0) : 0;
  const esTarjeta = f.metodo === 'Débito' || f.metodo === 'Crédito';

  const confirmar = async () => {
    setError('');
    if (!f.nombre.trim() || !f.telefono.trim() || !f.direccion.trim() || !f.departamento) return setError('Completa todos los datos de envío.');
    if (f.documento.trim() && !/^\d{8}$/.test(f.documento.trim())) return setError('El DNI debe tener 8 dígitos.');
    if (!f.metodo) return setError('Selecciona un método de pago.');
    let datosPago;
    if (esTarjeta) {
      const n = f.numero.replace(/\s/g, '');
      if (n.length !== 16) return setError('El número de tarjeta debe tener 16 dígitos.');
      if (!f.titular.trim()) return setError('Ingresa el nombre que aparece en la tarjeta.');
      if (!/^\d{2}\/\d{2}$/.test(f.vence)) return setError('La fecha de vencimiento debe tener el formato MM/AA.');
      if (f.cvv.length < 3) return setError('El CVV debe tener al menos 3 dígitos.');
      datosPago = { tarjetaTerminadaEn: n.slice(-4) };       // el número completo y el CVV NUNCA salen del navegador
    } else {
      if (f.yape.length !== 9) return setError('Ingresa un número de Yape válido (9 dígitos).');
      datosPago = { numeroYape: f.yape };
    }
    setEnviando(true);
    try {
      const res = await api.post('/pedidos', {
        items: cart.map((x) => ({ productoId: x.id, talla: x.talla, cantidad: x.cantidad })),   // el precio lo calcula el servidor
        cliente: { nombre: f.nombre.trim(), telefono: f.telefono.trim(), direccion: f.direccion.trim(), referencia: f.referencia.trim(), departamento: f.departamento, documento: f.documento.trim() || null },
        metodoPago: f.metodo, datosPago,
      });
      nav(`/pago/${res.id}`, { replace: true });   // el pedido queda "Pendiente de pago" con el stock reservado: se confirma en el siguiente paso
      clearCart();
    } catch (e) { setError(e.message); } finally { setEnviando(false); }
  };

  return (
    <Container className="py-5">
      <h2 className="mb-4">Finalizar compra</h2>
      <Row className="g-4">
        <Col lg={7}>
          <div className="stat-card h-auto mb-4">
            <h5 className="mb-3">Datos de envío</h5>
            <Row className="g-3">
              <Col md={6}><Form.Control placeholder="Nombre completo" value={f.nombre} onChange={set('nombre')} /></Col>
              <Col md={6}><Form.Control placeholder="Teléfono" value={f.telefono} onChange={set('telefono')} /></Col>
              <Col xs={12}><Form.Control placeholder="Dirección" value={f.direccion} onChange={set('direccion')} /></Col>
              <Col xs={12}><Form.Control placeholder="Referencia (opcional)" value={f.referencia} onChange={set('referencia')} /></Col>
              <Col xs={12}><Form.Control placeholder="DNI para la boleta (8 dígitos · obligatorio desde S/ 700)" inputMode="numeric" maxLength={8} value={f.documento} onChange={set('documento')} /></Col>
              <Col xs={12}>
                <Form.Select value={f.departamento} onChange={set('departamento')}>
                  <option value="">Selecciona tu departamento</option>
                  {Object.entries(envios.data || {}).map(([d, c]) => <option key={d} value={d}>{c === 0 ? `${d} - Envío gratis` : d}</option>)}
                </Form.Select>
              </Col>
            </Row>
          </div>
          <div className="stat-card h-auto">
            <h5 className="mb-3">Pago <small className="text-secondary fs-6">(simulado: no se procesan cobros reales · lo confirmarás en el siguiente paso)</small></h5>
            <Form.Select className="mb-3" value={f.metodo} onChange={set('metodo')}>
              <option value="">Método de pago</option><option>Débito</option><option>Crédito</option><option>Yape</option>
            </Form.Select>
            {esTarjeta && (
              <Row className="g-3">
                <Col xs={12}><Form.Control inputMode="numeric" placeholder="Número de tarjeta" value={f.numero} onChange={(e) => setF((s) => ({ ...s, numero: soloDigitos(e.target.value, 16).replace(/(.{4})/g, '$1 ').trim() }))} /></Col>
                <Col xs={12}><Form.Control placeholder="Nombre en la tarjeta" value={f.titular} onChange={set('titular')} /></Col>
                <Col xs={6}><Form.Control placeholder="MM/AA" value={f.vence} onChange={(e) => { const d = soloDigitos(e.target.value, 4); setF((s) => ({ ...s, vence: d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d })); }} /></Col>
                <Col xs={6}><Form.Control placeholder="CVV" inputMode="numeric" type="password" value={f.cvv} onChange={(e) => setF((s) => ({ ...s, cvv: soloDigitos(e.target.value, 4) }))} /></Col>
              </Row>
            )}
            {f.metodo === 'Yape' && <Form.Control inputMode="numeric" placeholder="Número de Yape (9 dígitos)" value={f.yape} onChange={(e) => setF((s) => ({ ...s, yape: soloDigitos(e.target.value, 9) }))} />}
          </div>
        </Col>
        <Col lg={5}>
          <div className="stat-card">
            <h5 className="mb-3">Resumen del pedido</h5>
            {cart.map((x) => (
              <div key={`${x.id}-${x.talla}`} className="d-flex gap-3 align-items-center mb-3">
                <img src={img(x.imagen)} alt="" className="cart-img" style={{ width: 56, height: 70 }} />
                <div className="flex-grow-1"><div>{x.nombre}</div><small className="text-secondary">{x.talla && `Talla ${x.talla} · `}x{x.cantidad}</small></div>
                <span>{money(x.precio * x.cantidad)}</span>
              </div>
            ))}
            <hr />
            <div className="d-flex justify-content-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="d-flex justify-content-between"><span>Envío</span><span>{money(envio)}</span></div>
            <div className="d-flex justify-content-between fs-5 mt-2"><strong>Total</strong><strong className="text-gold">{money(subtotal + envio)}</strong></div>
            {error && <Alert variant="danger" className="mt-3 py-2">{error}</Alert>}
            <Button variant="gold" className="w-100 mt-3" disabled={enviando} onClick={confirmar}>{enviando ? 'Reservando…' : 'Continuar al pago'}</Button>
            <p className="small text-secondary mt-2 mb-0">El total final se confirma en el servidor con los precios vigentes. Reservaremos tu stock mientras confirmas el pago.</p>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
