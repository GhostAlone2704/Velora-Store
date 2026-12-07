import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Container, Form } from 'react-bootstrap';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { Async, fecha, money, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';

/** Cuenta regresiva hasta que vence el plazo para pagar. Al llegar a 0 pide al servidor el estado real (él decide). */
function Cuenta({ hasta, alVencer }) {
  const [ms, setMs] = useState(() => new Date(hasta) - Date.now());
  useEffect(() => {
    const t = setInterval(() => setMs(new Date(hasta) - Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasta]);
  const vencido = ms <= 0;
  useEffect(() => {
    if (!vencido) return undefined;
    alVencer();
    const t = setInterval(alVencer, 4000);   // por si el reloj del navegador va adelantado respecto al servidor
    return () => clearInterval(t);
  }, [vencido]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = Math.max(0, Math.floor(ms / 1000));
  return <strong className={s < 60 ? 'text-danger' : 'text-gold'}>{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</strong>;
}

function Pendiente({ v, recargar }) {
  const { pedido, pago, codigoDemo } = v;
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const esTarjeta = pedido.metodoPago === 'Débito' || pedido.metodoPago === 'Crédito';
  const medio = esTarjeta ? `${pedido.metodoPago} •••• ${pedido.datosPago?.tarjetaTerminadaEn}` : `Yape ${pedido.datosPago?.numeroYape ?? ''}`;

  const confirmar = async () => {
    setError('');
    if (!/^\d{6}$/.test(codigo)) return setError('Ingresa el código de 6 dígitos.');
    setTrabajando(true);
    try { await api.post(`/pedidos/${pedido.id}/pago/confirmar`, { codigo }); }
    catch (e) { setError(e.message); setCodigo(''); }
    finally { setTrabajando(false); recargar(); }   // trae el estado real: aprobado, o cancelado si el banco lo rechazó
  };
  const cancelar = async () => {
    if (!confirm('¿Cancelar el pago? Se cancelará el pedido y se liberará el stock reservado.')) return;
    setTrabajando(true);
    try { await api.post(`/pedidos/${pedido.id}/pago/cancelar`); } catch (e) { setError(e.message); }
    finally { setTrabajando(false); recargar(); }
  };

  return (
    <>
      <h2 className="mb-1">Confirma tu pago</h2>
      <p className="text-secondary">Pedido <strong>{pedido.numero}</strong> · {medio}</p>
      <div className="stat-card h-auto mb-3">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span>Total a pagar</span><strong className="fs-4 text-gold">{money(pedido.total)}</strong>
        </div>
        <p className="small text-secondary mb-0">
          Reservamos tu stock. Tienes <Cuenta hasta={pago.expiraEn} alVencer={recargar} /> para confirmar; después el pedido se cancela y el stock se libera.
        </p>
      </div>

      <div className="stat-card h-auto">
        <h5 className="mb-3">Código de verificación</h5>
        {codigoDemo ? (
          <Alert variant="info" className="py-2 small">
            <strong>Mensaje simulado</strong> {esTarjeta ? 'del banco' : 'de Yape'}: «Velora: tu código de verificación es <strong className="fs-6">{codigoDemo}</strong>».
            <div className="mt-1 text-secondary">Modo demostración: en un cobro real este código llegaría a tu celular. Para ver un rechazo del banco usa una tarjeta que termine en <strong>0002</strong>.</div>
          </Alert>
        ) : <p className="small text-secondary">Te enviamos un código de 6 dígitos. Ingrésalo para autorizar el pago.</p>}
        <Form.Control className="mb-2 text-center fs-4" style={{ letterSpacing: '.4em' }} inputMode="numeric" maxLength={6} placeholder="••••••"
          value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && confirmar()} autoFocus />
        <p className="small text-secondary mb-3">Intentos usados: {pago.intentos} de {pago.intentosMax}</p>
        {error && <Alert variant="danger" className="py-2">{error}</Alert>}
        <div className="d-flex gap-2">
          <Button variant="gold" className="flex-grow-1" disabled={trabajando} onClick={confirmar}>{trabajando ? 'Procesando…' : `Pagar ${money(pedido.total)}`}</Button>
          <Button variant="outline-light" disabled={trabajando} onClick={cancelar}>Cancelar</Button>
        </div>
      </div>
    </>
  );
}

function Aprobado({ v }) {
  const { pedido, pago } = v;
  return (
    <div className="text-center py-3">
      <h2 className="text-gold">¡Pago confirmado!</h2>
      <p className="mb-1">Tu pedido <strong>{pedido.numero}</strong> está en proceso.</p>
      <p className="mb-1">Total pagado: <strong>{money(pedido.total)}</strong></p>
      <p className="small text-secondary">Operación {pago.referencia} · {fecha(pago.confirmadoEn)}</p>
      <Button as={Link} to={`/boleta/${pedido.id}`} variant="outline-light" className="me-2">Ver boleta</Button>
      <Button as={Link} to="/shop" variant="gold">Seguir comprando</Button>
    </div>
  );
}

function Fallido({ v }) {
  const { pedido, pago } = v;
  const { addToCart } = useStore();
  const nav = useNavigate();
  const reintentar = () => {   // el pedido se canceló y su stock se liberó: se vuelve a llenar el carrito para intentarlo de nuevo
    pedido.items.forEach((i) => addToCart({ id: i.productoId, nombre: i.nombre, precio: Number(i.precioUnitario), descuento: 0, imagen: i.imagen }, i.cantidad, i.talla));
    nav('/checkout');
  };
  return (
    <div className="text-center py-3">
      <h2>{pago.estado === 'Expirado' ? 'El plazo para pagar venció' : 'Pago no completado'}</h2>
      <Badge bg="danger" className="mb-3">Pedido {pedido.numero} cancelado</Badge>
      {pago.motivo && <p className="mb-1">{pago.motivo}.</p>}
      <p className="small text-secondary">El stock reservado ya volvió al catálogo y no se realizó ningún cobro.</p>
      <Button variant="gold" className="me-2" onClick={reintentar}>Volver a intentar</Button>
      <Button as={Link} to="/shop" variant="outline-light">Ir a la tienda</Button>
    </div>
  );
}

export default function Pago() {
  const { id } = useParams();
  const { user } = useStore();
  const r = useApi(`/pedidos/${id}/pago`);
  if (!user) return <Navigate to="/login" state={{ from: `/pago/${id}` }} replace />;
  return (
    <Container className="py-5" style={{ maxWidth: 560 }}>
      <Async state={r}>{(v) => v.pago.estado === 'Pendiente' ? <Pendiente v={v} recargar={r.reload} />
        : v.pago.estado === 'Aprobado' ? <Aprobado v={v} /> : <Fallido v={v} />}</Async>
    </Container>
  );
}
