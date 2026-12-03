import { useState } from 'react';
import { Alert, Badge, Button, Col, Container, Form, Row } from 'react-bootstrap';
import { Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { Async, fecha, money, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';

export default function Account() {
  const { user, actualizarUsuario, logout } = useStore();
  const pedidos = useApi('/pedidos/mios');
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
              <div className="d-flex justify-content-between flex-wrap"><strong>{p.numero}</strong><Badge bg="success">{p.estado}</Badge></div>
              <small className="text-secondary">{fecha(p.fecha)} · {p.metodoPago}</small>
              <ul className="small mt-2 mb-2">{p.items.map((i) => <li key={i.productoId + (i.talla || '')}>{i.nombre} {i.talla && `(${i.talla})`} × {i.cantidad}</li>)}</ul>
              <div className="text-end text-gold">{money(p.total)}</div>
            </div>
          ))}</Async>
        </Col>
      </Row>
    </Container>
  );
}
