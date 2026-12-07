import { Button, Container } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { Async, fecha, money, useApi } from '../lib.jsx';

// Hoja tipo papel: fondo blanco siempre, y al imprimir solo se ve la boleta (Imprimir → "Guardar como PDF").
const CSS = `
.boleta { background:#fff; color:#111; max-width:760px; margin:0 auto; padding:2rem; border-radius:8px; font-size:.92rem; position:relative; }
.boleta h1 { font-size:1.6rem; letter-spacing:.2em; margin:0; }
.boleta table { width:100%; border-collapse:collapse; }
.boleta th, .boleta td { padding:.35rem .4rem; border-bottom:1px solid #ddd; text-align:left; }
.boleta .num { text-align:right; white-space:nowrap; }
.boleta .caja { border:2px solid #111; padding:.6rem 1rem; text-align:center; }
.boleta .anulada { position:absolute; top:40%; left:50%; transform:translate(-50%,-50%) rotate(-20deg); font-size:4rem; font-weight:700; color:rgba(200,0,0,.28); border:6px solid rgba(200,0,0,.28); padding:0 1.5rem; pointer-events:none; }
@media print {
  body * { visibility:hidden; }
  .boleta, .boleta * { visibility:visible; }
  .boleta { position:absolute; left:0; top:0; width:100%; max-width:none; border-radius:0; }
  .no-print { display:none !important; }
}`;

export default function Boleta() {
  const { id } = useParams();
  const r = useApi(`/pedidos/${id}/comprobante`);
  return (
    <Container className="py-4">
      <style>{CSS}</style>
      {r.error && /no encontrad/i.test(r.error) && <p className="text-center text-secondary py-5">Este pedido no tiene boleta: la boleta se emite al confirmar el pago. <Link to="/cuenta">Volver a mis pedidos</Link></p>}
      {!(r.error && /no encontrad/i.test(r.error)) && <Async state={r}>{({ comprobante: c, pedido: p }) => (
        <>
          <div className="no-print d-flex justify-content-between mb-3" style={{ maxWidth: 760, margin: '0 auto' }}>
            <Button as={Link} to="/cuenta" variant="outline-light" size="sm">← Mis pedidos</Button>
            <Button variant="gold" size="sm" onClick={() => window.print()}>Descargar PDF / Imprimir</Button>
          </div>
          <div className="boleta">
            {c.anulado && <div className="anulada">ANULADA</div>}
            <div className="d-flex justify-content-between align-items-start gap-3 mb-4">
              <div>
                <h1>VELORA</h1>
                <div>Tienda de ropa en línea</div>
                <div className="text-muted">RUC 00000000000 (simulado)</div>
              </div>
              <div className="caja">
                <div><strong>BOLETA DE VENTA ELECTRÓNICA</strong></div>
                <div className="text-muted small">(simulada)</div>
                <div className="fs-5 mt-1"><strong>{c.numero}</strong></div>
              </div>
            </div>

            <div className="mb-3">
              <div><strong>Fecha de emisión:</strong> {fecha(c.fecha)}</div>
              <div><strong>Cliente:</strong> {c.clienteNombre}</div>
              <div><strong>DNI:</strong> {c.clienteDocumento || 'No consignado'}</div>
              <div><strong>Dirección de entrega:</strong> {p.cliente.direccion}, {p.cliente.departamento}</div>
              <div><strong>Pedido:</strong> {p.numero} · <strong>Pago:</strong> {p.metodoPago}</div>
            </div>

            <table className="mb-3">
              <thead><tr><th>Cant.</th><th>Descripción</th><th className="num">P. unit.</th><th className="num">Importe</th></tr></thead>
              <tbody>
                {p.items.map((i) => (
                  <tr key={i.productoId + (i.talla || '')}>
                    <td>{i.cantidad}</td><td>{i.nombre}{i.talla && ` (Talla ${i.talla})`}</td>
                    <td className="num">{money(i.precioUnitario)}</td><td className="num">{money(i.precioUnitario * i.cantidad)}</td>
                  </tr>))}
                <tr><td /><td>Envío a {p.cliente.departamento}</td><td /><td className="num">{money(p.envio)}</td></tr>
              </tbody>
            </table>

            <table style={{ maxWidth: 320, marginLeft: 'auto' }}>
              <tbody>
                <tr><td>Op. gravada</td><td className="num">{money(c.baseImponible)}</td></tr>
                <tr><td>IGV (18 %)</td><td className="num">{money(c.igv)}</td></tr>
                <tr><td><strong>Importe total</strong></td><td className="num"><strong>{money(c.total)}</strong></td></tr>
              </tbody>
            </table>

            <p className="text-muted small mt-4 mb-0">
              Comprobante simulado con fines académicos: no tiene validez tributaria. Los precios incluyen IGV.
              {c.anulado && ' Este comprobante fue anulado porque el pedido se canceló.'}
            </p>
          </div>
        </>
      )}</Async>}
    </Container>
  );
}
