import { useState } from 'react';
import { Alert, Button, Container, Form } from 'react-bootstrap';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Async, fecha, img, money, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';

// Debe coincidir con DevolucionService.MOTIVOS del backend (el servidor valida)
const MOTIVOS = ['Talla incorrecta', 'Producto defectuoso', 'Llegó dañado', 'No es lo que esperaba', 'Otro'];
const clave = (i) => `${i.productoId}|${i.talla || ''}`;

function Formulario({ e, pedidoId }) {
  const [cant, setCant] = useState({});
  const [motivo, setMotivo] = useState('');
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [hecha, setHecha] = useState(null);

  const elegidos = e.items.filter((i) => (cant[clave(i)] || 0) > 0);
  const reembolso = elegidos.reduce((t, i) => t + Number(i.precioUnitario) * cant[clave(i)], 0);
  const ajustar = (i, d) => setCant((c) => ({ ...c, [clave(i)]: Math.min(i.disponible, Math.max(0, (c[clave(i)] || 0) + d)) }));

  if (hecha) return (
    <div className="text-center py-3">
      <h2 className="text-gold">Solicitud enviada</h2>
      <p className="mb-1">Tu devolución <strong>{hecha.numero}</strong> quedó registrada.</p>
      <p className="small text-secondary">Te avisaremos en “Mi cuenta” cuando la revisemos. Reembolso estimado: {money(hecha.reembolso)}.</p>
      <Button as={Link} to="/cuenta" variant="gold">Ir a mi cuenta</Button>
    </div>
  );

  const enviar = async () => {
    setError('');
    if (!elegidos.length) return setError('Elige al menos un producto a devolver.');
    if (!motivo) return setError('Selecciona el motivo de la devolución.');
    setEnviando(true);
    try {
      setHecha(await api.post(`/pedidos/${pedidoId}/devolucion`, {
        motivo, comentario: comentario.trim() || null,
        items: elegidos.map((i) => ({ productoId: i.productoId, talla: i.talla, cantidad: cant[clave(i)] })),
      }));
    } catch (err) { setError(err.message); } finally { setEnviando(false); }
  };

  return (
    <>
      <h2 className="mb-1">Solicitar devolución</h2>
      {e.venceEn && <p className="text-secondary small">Puedes devolver hasta el {fecha(e.venceEn)}.</p>}
      {!e.elegible && <Alert variant="warning">{e.razon}</Alert>}
      <div className="stat-card h-auto mb-3">
        <h5 className="mb-3">Productos del pedido</h5>
        {e.items.map((i) => (
          <div key={clave(i)} className="d-flex gap-3 align-items-center mb-3">
            <img src={img(i.imagen)} alt="" className="cart-img" style={{ width: 56, height: 70 }} />
            <div className="flex-grow-1">
              <div>{i.nombre}</div>
              <small className="text-secondary">{i.talla && `Talla ${i.talla} · `}{money(i.precioUnitario)} c/u · comprado x{i.comprado}{i.devuelto > 0 && ` · ya en devolución x${i.devuelto}`}</small>
            </div>
            {e.elegible && i.disponible > 0 ? (
              <div className="d-flex align-items-center gap-2">
                <Button size="sm" variant="outline-light" aria-label="Menos" onClick={() => ajustar(i, -1)}>−</Button>
                <span style={{ minWidth: 20, textAlign: 'center' }}>{cant[clave(i)] || 0}</span>
                <Button size="sm" variant="outline-light" aria-label="Más" onClick={() => ajustar(i, 1)}>+</Button>
              </div>
            ) : <small className="text-secondary">No disponible</small>}
          </div>
        ))}
      </div>
      {e.elegible && (
        <div className="stat-card h-auto">
          <Form.Select className="mb-3" value={motivo} onChange={(ev) => setMotivo(ev.target.value)}>
            <option value="">Motivo de la devolución</option>{MOTIVOS.map((m) => <option key={m}>{m}</option>)}
          </Form.Select>
          <Form.Control as="textarea" rows={3} maxLength={500} className="mb-3" placeholder="Cuéntanos más (opcional)" value={comentario} onChange={(ev) => setComentario(ev.target.value)} />
          <div className="d-flex justify-content-between mb-1"><span>Reembolso estimado</span><strong className="text-gold">{money(reembolso)}</strong></div>
          <p className="small text-secondary">Se reembolsa el valor de los productos devueltos al método de pago original (simulado); el costo de envío no se reembolsa.</p>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}
          <Button variant="gold" className="w-100" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</Button>
        </div>
      )}
      <Button as={Link} to="/cuenta" variant="link" className="mt-3 px-0">← Volver a mi cuenta</Button>
    </>
  );
}

export default function Devolucion() {
  const { id } = useParams();
  const { user } = useStore();
  const r = useApi(`/pedidos/${id}/devolvible`);
  if (!user) return <Navigate to="/login" state={{ from: `/devolucion/${id}` }} replace />;
  return <Container className="py-5" style={{ maxWidth: 640 }}><Async state={r}>{(e) => <Formulario e={e} pedidoId={id} />}</Async></Container>;
}
