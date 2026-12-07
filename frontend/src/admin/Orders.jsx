import { useMemo, useState } from 'react';
import { Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap';
import { api } from '../api.js';
import { descargarCsv } from '../csv.js';
import HistorialPedido from '../components/HistorialPedido.jsx';
import { Async, fecha, img, money, useApi } from '../lib.jsx';

const ESTADOS = ['Pendiente de pago', 'En proceso', 'Enviado', 'Completado', 'Cancelado'];
const PASOS = ['Pendiente de pago', 'En proceso', 'Enviado', 'Completado'];
// Debe coincidir con PedidoEstadoService.TRANSICIONES del backend (el servidor es quien manda; esto solo evita opciones inválidas)
// "Pendiente de pago" → "En proceso" solo ocurre cuando el cliente confirma el pago (no es una acción del administrador)
const TRANSICIONES = { 'Pendiente de pago': ['Cancelado'], 'En proceso': ['Enviado', 'Cancelado'], Enviado: ['Completado', 'Cancelado'], Completado: [], Cancelado: [] };
const SIN_FILTROS = { q: '', estado: '', desde: '', hasta: '' };

const COLUMNAS = [
  ['N°', (p) => p.numero], ['Fecha', (p) => fecha(p.fecha)], ['Cliente', (p) => p.cliente.nombre], ['Teléfono', (p) => p.cliente.telefono],
  ['Dirección', (p) => `${p.cliente.direccion}, ${p.cliente.departamento}`], ['Tipo de cliente', (p) => (p.usuarioId ? 'Registrado' : 'Invitado')],
  ['Pago', (p) => p.metodoPago], ['Subtotal', (p) => p.subtotal], ['Envío', (p) => p.envio], ['Total', (p) => p.total], ['Estado', (p) => p.estado],
  ['Productos', (p) => p.items.map((i) => `${i.nombre}${i.talla ? ` (${i.talla})` : ''} x${i.cantidad}`).join('; ')],
];

/** Barra de progreso según el estado actual; debajo se muestra el historial real con fechas. */
function Linea({ estado }) {
  if (estado === 'Cancelado') return <p className="va-linea__cancel"><Badge bg="danger">Cancelado</Badge> El pedido fue cancelado.</p>;
  const actual = PASOS.indexOf(estado);
  return (
    <ol className="va-linea" aria-label="Seguimiento del pedido">
      {PASOS.map((s, i) => <li key={s} className={i < actual ? 'hecho' : i === actual ? 'actual' : ''}><span />{s}</li>)}
    </ol>
  );
}

export default function Orders() {
  const r = useApi('/admin/pedidos');
  const [f, setF] = useState(SIN_FILTROS);
  const [ver, setVer] = useState(null);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const cambiar = async (p, estado) => {
    if (estado === 'Cancelado' && !confirm(`¿Cancelar el pedido ${p.numero}? Se devolverá el stock al catálogo y no se podrá reactivar.`)) return;
    try { await api.put(`/admin/pedidos/${p.id}/estado`, { estado }); r.reload(); setVer((v) => (v && v.id === p.id ? { ...v, estado } : v)); } catch (e) { alert(e.message); }
  };
  const borrar = async (p) => { if (confirm(`¿Eliminar el pedido ${p.numero}?`)) { await api.del(`/admin/pedidos/${p.id}`).catch((e) => alert(e.message)); setVer(null); r.reload(); } };

  const filtrados = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const d = f.desde ? new Date(`${f.desde}T00:00:00`) : null;
    const h = f.hasta ? new Date(`${f.hasta}T23:59:59`) : null;
    return (r.data || []).filter((p) => {
      const t = new Date(p.fecha);
      return (!q || [p.numero, p.cliente.nombre, p.cliente.telefono].some((x) => String(x || '').toLowerCase().includes(q)))
        && (!f.estado || p.estado === f.estado) && (!d || t >= d) && (!h || t <= h);
    });
  }, [r.data, f]);
  const hayFiltros = JSON.stringify(f) !== JSON.stringify(SIN_FILTROS);
  const suma = filtrados.filter((p) => p.estado !== 'Cancelado').reduce((t, p) => t + Number(p.total), 0);

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
        <div><h2 className="mb-0">Ventas</h2><p className="text-secondary mb-0">Pedidos registrados desde el checkout (base de datos en Render).</p></div>
        <Button variant="outline-light" disabled={!filtrados.length} onClick={() => descargarCsv('ventas', COLUMNAS, filtrados)}>Exportar CSV ({filtrados.length})</Button>
      </div>

      <Row className="g-2 mb-3 align-items-end">
        <Col md={4}><Form.Label className="small mb-1">Buscar</Form.Label><Form.Control value={f.q} onChange={set('q')} placeholder="N° de pedido, cliente o teléfono" /></Col>
        <Col md={2} xs={6}><Form.Label className="small mb-1">Estado</Form.Label>
          <Form.Select value={f.estado} onChange={set('estado')}><option value="">Todos</option>{ESTADOS.map((s) => <option key={s}>{s}</option>)}</Form.Select></Col>
        <Col md={2} xs={6}><Form.Label className="small mb-1">Desde</Form.Label><Form.Control type="date" value={f.desde} max={f.hasta || undefined} onChange={set('desde')} /></Col>
        <Col md={2} xs={6}><Form.Label className="small mb-1">Hasta</Form.Label><Form.Control type="date" value={f.hasta} min={f.desde || undefined} onChange={set('hasta')} /></Col>
        <Col md={2} xs={6}><Button variant="outline-light" className="w-100" disabled={!hayFiltros} onClick={() => setF(SIN_FILTROS)}>Limpiar</Button></Col>
      </Row>
      <p className="small text-secondary">{filtrados.length} pedido{filtrados.length === 1 ? '' : 's'} · ventas sin contar cancelados: <strong className="text-gold">{money(suma)}</strong></p>

      <Async state={r}>{(lista) => lista.length === 0 ? <p className="text-secondary">Todavía no hay ventas.</p> : filtrados.length === 0 ? <p className="text-secondary">Ningún pedido coincide con los filtros.</p> : (
        <Table responsive hover className="align-middle">
          <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Pago</th><th>Total</th><th>Estado</th><th></th></tr></thead>
          <tbody>{filtrados.map((p) => (
            <tr key={p.id}><td>{p.numero}</td><td>{fecha(p.fecha)}</td><td>{p.cliente.nombre}<div className="small text-secondary">{p.usuarioId ? 'Registrado' : 'Invitado'}</div></td><td>{p.metodoPago}</td><td className="text-gold">{money(p.total)}</td><td><select className="va-estado" value={p.estado} disabled={!TRANSICIONES[p.estado]?.length} onChange={(e) => cambiar(p, e.target.value)} aria-label={`Estado del pedido ${p.numero}`}>{[p.estado, ...(TRANSICIONES[p.estado] || [])].map((s) => <option key={s}>{s}</option>)}</select></td>
              <td className="text-end text-nowrap"><Button size="sm" variant="outline-light" className="me-2" onClick={() => setVer(p)}>Detalle</Button><Button size="sm" variant="outline-danger" onClick={() => borrar(p)}>Eliminar</Button></td></tr>))}</tbody>
        </Table>
      )}</Async>

      <Modal show={!!ver} onHide={() => setVer(null)} size="lg" scrollable>
        {ver && <><Modal.Header closeButton><Modal.Title>Pedido {ver.numero} <small className="text-secondary fs-6">· {fecha(ver.fecha)}</small></Modal.Title></Modal.Header>
          <Modal.Body>
            <Linea estado={ver.estado} />
            <h6 className="text-secondary text-uppercase small">Historial</h6>
            <div className="mb-3"><HistorialPedido key={ver.id + ver.estado} pedidoId={ver.id} mostrarActor /></div>
            <Row className="g-3 mb-3">
              <Col md={6}><h6 className="text-secondary text-uppercase small">Cliente</h6>
                <p className="mb-1"><strong>{ver.cliente.nombre}</strong> <Badge bg="secondary">{ver.usuarioId ? 'Registrado' : 'Invitado'}</Badge></p>
                <p className="mb-1 small">Tel.: <a href={`tel:${ver.cliente.telefono}`}>{ver.cliente.telefono}</a></p></Col>
              <Col md={6}><h6 className="text-secondary text-uppercase small">Entrega</h6>
                <p className="mb-1 small">{ver.cliente.direccion}, {ver.cliente.departamento}</p>
                {ver.cliente.referencia && <p className="mb-1 small text-secondary">Ref.: {ver.cliente.referencia}</p>}</Col>
            </Row>
            <h6 className="text-secondary text-uppercase small">Productos</h6>
            <ul className="va-items">{ver.items.map((i) => (
              <li key={i.productoId + (i.talla || '')}>
                <img src={img(i.imagen)} alt="" loading="lazy" />
                <span className="va-items__n">{i.nombre}<small>{i.talla ? `Talla ${i.talla} · ` : ''}{money(i.precioUnitario)} c/u</small></span>
                <span>× {i.cantidad}</span><strong>{money(i.precioUnitario * i.cantidad)}</strong>
              </li>))}</ul>
            <div className="d-flex justify-content-between"><span>Subtotal</span><span>{money(ver.subtotal)}</span></div>
            <div className="d-flex justify-content-between"><span>Envío</span><span>{money(ver.envio)}</span></div>
            <div className="d-flex justify-content-between fs-5"><strong>Total</strong><strong className="text-gold">{money(ver.total)}</strong></div>
            <p className="small text-secondary mt-2 mb-0">Pago: {ver.metodoPago}{ver.datosPago?.tarjetaTerminadaEn && ` •••• ${ver.datosPago.tarjetaTerminadaEn}`}{ver.datosPago?.numeroYape && ` ${ver.datosPago.numeroYape}`}</p>
          </Modal.Body>
          <Modal.Footer className="justify-content-between">
            <label className="d-flex align-items-center gap-2 small">Estado
              <select className="va-estado" value={ver.estado} disabled={!TRANSICIONES[ver.estado]?.length} onChange={(e) => cambiar(ver, e.target.value)}>{[ver.estado, ...(TRANSICIONES[ver.estado] || [])].map((s) => <option key={s}>{s}</option>)}</select></label>
            <a className="small" href={`/boleta/${ver.id}`} target="_blank" rel="noreferrer">Ver boleta</a>
            <Button variant="outline-light" onClick={() => setVer(null)}>Cerrar</Button>
          </Modal.Footer></>}
      </Modal>
    </>
  );
}
