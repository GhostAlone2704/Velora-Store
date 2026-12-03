import { Badge, Button, ListGroup } from 'react-bootstrap';
import { api } from '../api.js';
import { Async, fecha, useApi } from '../lib.jsx';

export default function Notifications() {
  const r = useApi('/admin/notificaciones');
  const leerTodas = async () => { await api.post('/admin/notificaciones/leer'); r.reload(); };
  const leer = async (id) => { await api.post(`/admin/notificaciones/${id}/leer`); r.reload(); };
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4"><div><h2 className="mb-0">Notificaciones</h2><p className="text-secondary mb-0">Altas de usuarios y ventas nuevas.</p></div><Button variant="outline-gold" onClick={leerTodas}>Marcar todas como leídas</Button></div>
      <Async state={r}>{(lista) => lista.length === 0 ? <p className="text-secondary">Sin notificaciones.</p> : (
        <ListGroup variant="flush">{lista.map((n) => (
          <ListGroup.Item key={n.id} action={!n.leida} onClick={() => !n.leida && leer(n.id)} className="bg-transparent text-body d-flex justify-content-between">
            <span>{!n.leida && <Badge bg="warning" text="dark" className="me-2">Nueva</Badge>}{n.mensaje}</span><small className="text-secondary">{fecha(n.fecha)}</small>
          </ListGroup.Item>))}</ListGroup>
      )}</Async>
    </>
  );
}
