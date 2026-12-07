import { useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap';
import { api } from '../api.js';
import { Async, fecha, img, money, useApi } from '../lib.jsx';

const ESTADOS = ['Solicitada', 'Aprobada', 'Completada', 'Rechazada'];
const BG = { Solicitada: 'warning', Aprobada: 'info', Completada: 'success', Rechazada: 'danger' };
// Debe coincidir con DevolucionService.TRANSICIONES del backend (el servidor es quien manda)
const ACCIONES = {
  Solicitada: [['Aprobada', 'Aprobar devolución', 'gold'], ['Rechazada', 'Rechazar', 'outline-danger']],
  Aprobada: [['Completada', 'Confirmar recepción y reembolsar', 'gold'], ['Rechazada', 'Rechazar', 'outline-danger']],
  Completada: [], Rechazada: [],
};

export default function Returns() {
  const r = useApi('/admin/devoluciones');
  const [estado, setEstado] = useState('');
  const [q, setQ] = useState('');
  const [ver, setVer] = useState(null);
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  const filtradas = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (r.data || []).filter((d) => (!estado || d.estado === estado)
      && (!t || [d.numero, d.pedidoNumero, d.clienteNombre].some((x) => String(x || '').toLowerCase().includes(t))));
  }, [r.data, estado, q]);
  const pendientes = (r.data || []).filter((d) => d.estado === 'Solicitada' || d.estado === 'Aprobada').length;

  const abrir = (d) => { setVer(d); setNota(''); setError(''); };
  const cambiar = async (d, nuevo) => {
    setError('');
    if (nuevo === 'Rechazada' && !nota.trim()) return setError('Escribe el motivo del rechazo: el cliente lo verá.');
    if (nuevo === 'Completada' && !confirm(`¿Confirmas que recibiste los productos de ${d.numero} en buen estado?\nSe repondrá el stock en el catálogo y se emitirá la nota de crédito por ${money(d.reembolso)}.`)) return;
    setTrabajando(true);
    try {
      setVer(await api.put(`/admin/devoluciones/${d.id}/estado`, { estado: nuevo, nota: nota.trim() || null }));
      setNota('');
    } catch (e) { setError(e.message); } finally { setTrabajando(false); r.reload(); }
  };

  return (
    <>
      <div className="mb-3">
        <h2 className="mb-0">Devoluciones</h2>
        <p className="text-secondary mb-0">Solicitudes de clientes sobre pedidos entregados. {pendientes > 0 && <strong className="text-gold">{pendientes} por atender.</strong>}</p>
      </div>
      <Row className="g-2 mb-3 align-items-end">
        <Col md={6}><Form.Label className="small mb-1">Buscar</Form.Label><Form.Control value={q} onChange={(e) => setQ(e.target.value)} placeholder="N° de devolución, pedido o cliente" /></Col>
        <Col md={3} xs={6}><Form.Label className="small mb-1">Estado</Form.Label>
          <Form.Select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{ESTADOS.map((s) => <option key={s}>{s}</option>)}</Form.Select></Col>
      </Row>

      <Async state={r}>{(lista) => lista.length === 0 ? <p className="text-secondary">Todavía no hay devoluciones.</p> : filtradas.length === 0 ? <p className="text-secondary">Ninguna devolución coincide con los filtros.</p> : (
        <Table responsive hover className="align-middle">
          <thead><tr><th>N°</th><th>Fecha</th><th>Pedido</th><th>Cliente</th><th>Motivo</th><th>Reembolso</th><th>Estado</th><th></th></tr></thead>
          <tbody>{filtradas.map((d) => (
            <tr key={d.id}><td>{d.numero}</td><td>{fecha(d.fecha)}</td><td>{d.pedidoNumero}</td><td>{d.clienteNombre}</td><td>{d.motivo}</td>
              <td className="text-gold">{money(d.reembolso)}</td>
              <td><Badge bg={BG[d.estado]} text={d.estado === 'Solicitada' ? 'dark' : undefined}>{d.estado}</Badge></td>
              <td className="text-end"><Button size="sm" variant="outline-light" onClick={() => abrir(d)}>{ACCIONES[d.estado].length ? 'Gestionar' : 'Detalle'}</Button></td></tr>))}</tbody>
        </Table>
      )}</Async>

      <Modal show={!!ver} onHide={() => setVer(null)} size="lg" scrollable>
        {ver && <><Modal.Header closeButton>
          <Modal.Title>{ver.numero} <Badge bg={BG[ver.estado]} text={ver.estado === 'Solicitada' ? 'dark' : undefined} className="fs-6 ms-2">{ver.estado}</Badge></Modal.Title></Modal.Header>
          <Modal.Body>
            <p className="small text-secondary mb-3">Pedido {ver.pedidoNumero} · {ver.clienteNombre} · solicitada el {fecha(ver.fecha)}</p>
            <h6 className="text-secondary text-uppercase small">Motivo</h6>
            <p className="mb-1"><strong>{ver.motivo}</strong></p>
            {ver.comentario && <p className="small">{ver.comentario}</p>}
            <h6 className="text-secondary text-uppercase small mt-3">Productos a devolver</h6>
            <ul className="va-items">{ver.items.map((i) => (
              <li key={i.productoId + (i.talla || '')}>
                <img src={img(i.imagen)} alt="" loading="lazy" />
                <span className="va-items__n">{i.nombre}<small>{i.talla ? `Talla ${i.talla} · ` : ''}{money(i.precioUnitario)} c/u</small></span>
                <span>× {i.cantidad}</span><strong>{money(i.precioUnitario * i.cantidad)}</strong>
              </li>))}</ul>
            <div className="d-flex justify-content-between fs-5"><strong>Reembolso</strong><strong className="text-gold">{money(ver.reembolso)}</strong></div>
            <p className="small text-secondary">El costo de envío no se reembolsa. Al confirmar la recepción el stock vuelve al catálogo.</p>
            {ver.notaCredito && <p className="small mb-1">Nota de crédito (simulada): <strong>{ver.notaCredito}</strong>{ver.completadaEn && ` · ${fecha(ver.completadaEn)}`}</p>}
            {ver.notaAdmin && <p className="small mb-1">Nota: {ver.notaAdmin}</p>}
            {ACCIONES[ver.estado].length > 0 && <>
              <Form.Control as="textarea" rows={2} maxLength={300} className="mt-3" placeholder="Nota para el cliente (obligatoria al rechazar)" value={nota} onChange={(e) => setNota(e.target.value)} />
              {error && <Alert variant="danger" className="py-2 mt-2 mb-0">{error}</Alert>}
            </>}
          </Modal.Body>
          <Modal.Footer className="justify-content-between">
            <Button variant="outline-light" onClick={() => setVer(null)}>Cerrar</Button>
            <span className="d-flex gap-2">{ACCIONES[ver.estado].map(([nuevo, texto, variante]) => (
              <Button key={nuevo} variant={variante} disabled={trabajando} onClick={() => cambiar(ver, nuevo)}>{texto}</Button>))}</span>
          </Modal.Footer></>}
      </Modal>
    </>
  );
}
