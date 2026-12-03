import { useState } from 'react';
import { Badge, Button, Table } from 'react-bootstrap';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icons.jsx';
import Logo from '../components/Logo.jsx';
import { Async, fecha, money, useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';
import { useTheme } from '../theme.jsx';
import '../admin/admin.css';

/** Panel del repartidor: mismo marco visual que el panel de administración, con una sola pantalla. */
export default function RepartidorLayout() {
  const { user, logout } = useStore();
  const { modo, alternar } = useTheme();
  const r = useApi('/repartidor/pedidos');
  const h = useApi('/repartidor/historial');
  const pendientes = r.data || [];
  const hechos = h.data || [];
  const enRuta = pendientes.reduce((t, p) => t + Number(p.total || 0), 0);
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();

  // La API vuelve a validar el rol en cada petición: esta redirección es solo cortesía de interfaz.
  if (!user) return <Navigate to="/login" state={{ from: '/repartidor' }} replace />;
  if (user.rol !== 'repartidor') return <Navigate to="/" replace />;

  const oscuro = modo === 'dark';
  const nombre = `${user.nombre || ''} ${user.apellido || ''}`.trim() || 'Repartidor';
  const iniciales = (user.nombre || user.email || 'R').slice(0, 2).toUpperCase();
  const salir = () => { logout(); nav('/'); };
  const entregar = async (p) => {
    if (!confirm(`¿Confirmas que entregaste el pedido ${p.numero}?`)) return;
    try { await api.put(`/repartidor/pedidos/${p.id}/entregar`, {}); } catch (e) { alert(e.message); }
    r.reload(); h.reload();
  };

  return (
    <div className="va">
      <aside className="va-side">
        <Link to="/repartidor" className="va-side__logo" aria-label="Velora, entregas"><Logo size="md" /></Link>
        <nav className="va-nav" aria-label="Panel">
          <a href="/repartidor" className="active" onClick={(e) => { e.preventDefault(); r.reload(); h.reload(); }}><Icon name="cart" />Entregas</a>
        </nav>
        <div className="va-user">
          <button type="button" className="va-user__btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
            <span className="va-avatar">{iniciales}</span>
            <span><strong>{nombre}</strong><small>Repartidor</small></span>
            <Icon name="chevD" className="va-user__flecha" />
          </button>
          {menu && <div className="va-user__menu"><Link to="/shop">Ver la tienda</Link><Link to="/cuenta">Mi cuenta</Link></div>}
        </div>
        <button type="button" className="va-salir" onClick={salir}><Icon name="logout" />Cerrar sesión</button>
      </aside>

      <div className="va-main">
        <header className="va-top">
          <div />
          <div className="va-top__acciones">
            <button type="button" className="va-icono" onClick={alternar} aria-pressed={oscuro} aria-label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} title={oscuro ? 'Modo claro' : 'Modo oscuro'}>
              <Icon name={oscuro ? 'moon' : 'sun'} />
            </button>
          </div>
        </header>
        <section className="va-content">
          <h2>Entregas</h2>
          <p className="text-secondary">Pedidos despachados por el administrador que están pendientes de entrega.</p>

          <section className="va-kpis" aria-label="Indicadores" style={{ marginBottom: '1.1rem' }}>
            {[['Por entregar', 'truck', pendientes.length], ['Monto en ruta', 'receipt', money(enRuta)], ['Entregadas', 'package', hechos.length]].map(([t, i, v]) => (
              <article key={t} className="va-card va-kpi">
                <span className="va-kpi__icono"><Icon name={i} /></span>
                <div><p className="va-kpi__t">{t}</p><p className="va-kpi__v">{v}</p></div>
              </article>))}
          </section>

          <section className="va-card" style={{ marginBottom: '1.1rem' }}>
            <div className="va-card__head"><div className="va-card__tit"><Icon name="truck" /><h2>Por entregar</h2></div></div>
            <Async state={r}>{(lista) => lista.length === 0 ? <p className="va-vacio">No tienes entregas pendientes. Cuando el administrador despache un pedido aparecerá aquí.</p> : (
              <div style={{ overflowX: 'auto' }}><Table hover className="align-middle mb-0">
                <thead><tr><th>N°</th><th>Fecha</th><th>Cliente</th><th>Dirección</th><th>Total</th><th></th></tr></thead>
                <tbody>{lista.map((p) => (
                  <tr key={p.id}>
                    <td>{p.numero}<div><Badge bg="info">{p.estado}</Badge></div></td>
                    <td>{fecha(p.fecha)}</td>
                    <td>{p.cliente.nombre}<div className="small text-secondary"><a href={`tel:${p.cliente.telefono}`}>{p.cliente.telefono}</a></div></td>
                    <td>{p.cliente.direccion}, {p.cliente.departamento}{p.cliente.referencia && <div className="small text-secondary">Ref.: {p.cliente.referencia}</div>}</td>
                    <td className="text-gold">{money(p.total)}</td>
                    <td className="text-end text-nowrap"><Button size="sm" variant="outline-light" onClick={() => entregar(p)}>Marcar entregado</Button></td>
                  </tr>))}</tbody>
              </Table></div>
            )}</Async>
          </section>

          <section className="va-card">
            <div className="va-card__head"><div className="va-card__tit"><Icon name="package" /><h2>Entregas recientes</h2></div></div>
            {hechos.length === 0 ? <p className="va-vacio">Aún no has completado entregas.</p> : (
              <ul className="va-pedidos">{hechos.map((p) => (
                <li key={p.id}><span>{p.numero}</span><span>{p.cliente.nombre}</span><span>{money(p.total)}</span></li>))}</ul>
            )}
          </section>
        </section>
      </div>
    </div>
  );
}
