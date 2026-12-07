import { Async, fecha, useApi } from '../lib.jsx';

/** Línea de tiempo real de un pedido (estados con fecha y quién los hizo). Úsalo con key={id + estado} para refrescar. */
export default function HistorialPedido({ pedidoId, mostrarActor = false }) {
  const h = useApi(`/pedidos/${pedidoId}/historial`);
  return (
    <Async state={h}>{(eventos) => (
      <ul className="list-unstyled small mb-0">
        {eventos.map((e, i) => (
          <li key={i} className="d-flex gap-2 py-1 border-top">
            <strong style={{ minWidth: '6.5rem' }}>{e.estado}</strong>
            <span className="text-secondary flex-grow-1">
              {fecha(e.fecha)}{e.nota && ` · ${e.nota}`}{mostrarActor && ` · ${e.actor}`}
            </span>
          </li>
        ))}
      </ul>
    )}</Async>
  );
}
