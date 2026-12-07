import { useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Row } from 'react-bootstrap';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import HistorialPedido from '../components/HistorialPedido.jsx';
import { Async, fecha, money, useApi } from '../lib.jsx';

const BG_PEDIDO = { Cancelado: 'danger', Completado: 'success', 'Pendiente de pago': 'secondary', Enviado: 'info' };
const BG_DEV = { Solicitada: 'warning', Aprobada: 'info', Completada: 'success', Rechazada: 'danger' };
const AYUDA_DEV = {
  Solicitada: 'Estamos revisando tu solicitud.',
  Aprobada: 'Aprobada: entrega los productos en nuestra tienda; el reembolso se hace al recibirlos.',
  Completada: 'Productos recibidos: reembolso realizado al método de pago original (simulado).',
  Rechazada: 'Solicitud rechazada.',
};
import { useStore } from '../store.jsx';

export default function Account() {
  const { user, actualizarUsuario, logout } = useStore();
  const pedidos = useApi('/pedidos/mios');
  const devs = useApi('/devoluciones/mias');
  const [f, setF] = useState({ nombre: user?.nombre || '', apellido: user?.apellido || '', telefono: user?.telefono || '', passwordActual: '', passwordNueva: '' });
  const [msg, setMsg] = useState(null);
  if (!user) return <Navigate to="/login" replace />;
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    try {
      actualizarUsuario(await api.put('/me', f));
      setF((s) => ({ ...s, passwordActual: '', passwordNueva: '' }));
      setMsg({ v: 'success', t: 'Datos actualizados.' });
    } catch (err) { setMsg({ v: 'danger', t: err.message }); }
  };

  return (
    <Container className="py-5">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="mb-0">Mi cuenta</h2>
        <Button variant="outline-light" size="sm" onClick={logout}>Cerrar sesión</Button>
      </div>
      <Row className="g-4">
        <Col lg={5}>
          <Form onSubmit={guardar} className="stat-card">
            <p className="text-secondary small">{user.email}</p>
            <Form.Control className="mb-3" placeholder="Nombre" value={f.nombre} onChange={set('nombre')} />
            <Form.Control className="mb-3" placeholder="Apellido" value={f.apellido} onChange={set('apellido')} />
            <Form.Control className="mb-3" placeholder="Teléfono" value={f.telefono} onChange={set('telefono')} />
            <Form.Control className="mb-3" type="password" placeholder="Contraseña actual (solo para cambiarla)" value={f.passwordActual} onChange={set('passwordActual')} />
            <Form.Control className="mb-3" type="password" placeholder="Nueva contraseña" value={f.passwordNueva} onChange={set('passwordNueva')} />
            {msg && <Alert variant={msg.v} className="py-2">{msg.t}</Alert>}
            <Button type="submit" variant="gold" className="w-100">Guardar cambios</Button>
          </Form>
        </Col>
        <Col lg={7}>
          <h4 className="mb-3">Mis pedidos</h4>
          <Async state={pedidos}>{(lista) => lista.length === 0 ? <p className="text-secondary">Todavía no has realizado compras.</p> : lista.map((p) => (
            <div key={p.id} className="stat-card mb-3">
              <div className="d-flex justify-content-between flex-wrap"><strong>{p.numero}</strong><Badge bg={BG_PEDIDO[p.estado] || 'warning'} text={p.estado === 'En proceso' || p.estado === 'Enviado' ? 'dark' : undefined}>{p.estado}</Badge></div>
              <small className="text-secondary">{fecha(p.fecha)} · {p.metodoPago}</small>
              <ul className="small mt-2 mb-2">{p.items.map((i) => <li key={i.productoId + (i.talla || '')}>{i.nombre} {i.talla && `(${i.talla})`} × {i.cantidad}</li>)}</ul>
              <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
                <span className="d-flex gap-3 small">
                  {p.estado === 'Pendiente de pago' ? <Button as={Link} to={`/pago/${p.id}`} size="sm" variant="gold">Completar pago</Button> : <Link to={`/boleta/${p.id}`}>Ver boleta</Link>}
                  {p.estado === 'Completado' && <Link to={`/devolucion/${p.id}`}>Solicitar devolución</Link>}
                </span>
                <span className="text-gold">{money(p.total)}</span></div>
              <details className="small mt-2"><summary className="text-secondary" style={{ cursor: 'pointer' }}>Ver seguimiento</summary><div className="mt-2"><HistorialPedido pedidoId={p.id} /></div></details>
            </div>
          ))}</Async>

          <h4 className="mb-3 mt-4">Mis devoluciones</h4>
          <Async state={devs}>{(lista) => lista.length === 0 ? <p className="text-secondary">No tienes devoluciones.</p> : lista.map((d) => (
            <div key={d.id} className="stat-card mb-3">
              <div className="d-flex justify-content-between flex-wrap"><strong>{d.numero}</strong><Badge bg={BG_DEV[d.estado]} text={d.estado === 'Solicitada' ? 'dark' : undefined}>{d.estado}</Badge></div>
              <small className="text-secondary">Pedido {d.pedidoNumero} · {fecha(d.fecha)} · {d.motivo}</small>
              <ul className="small mt-2 mb-2">{d.items.map((i) => <li key={i.productoId + (i.talla || '')}>{i.nombre} {i.talla && `(${i.talla})`} × {i.cantidad}</li>)}</ul>
              <p className="small mb-1">{AYUDA_DEV[d.estado]}</p>
              {d.notaAdmin && <p className="small text-secondary mb-1">Nota de la tienda: {d.notaAdmin}</p>}
              <div className="d-flex justify-content-between small"><span className="text-secondary">{d.notaCredito && `Nota de crédito ${d.notaCredito}`}</span><span className="text-gold">{money(d.reembolso)}</span></div>
            </div>
          ))}</Async>
        </Col>
      </Row>
    </Container>
  );
}
