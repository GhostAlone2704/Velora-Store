import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import Logo from '../components/Logo.jsx';
import { useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';
import { useTheme } from '../theme.jsx';
import './admin.css';
import Content from './Content.jsx';
import Dashboard from './Dashboard.jsx';
import Database from './Database.jsx';
import Notifications from './Notifications.jsx';
import Orders from './Orders.jsx';
import Products from './Products.jsx';
import Returns from './Returns.jsx';
import Users from './Users.jsx';

const LINKS = [['', 'home', 'Dashboard'], ['productos', 'tag', 'Productos'], ['pedidos', 'cart', 'Ventas'], ['devoluciones', 'package', 'Devoluciones'], ['usuarios', 'users', 'Usuarios'], ['contenido', 'image', 'Contenido'], ['base-datos', 'shield', 'Base de datos'], ['notificaciones', 'bell', 'Notificaciones']];

/** Marco del panel: barra lateral, buscador, modo claro/oscuro, campana y usuario. */
export default function AdminLayout() {
  const { user, logout } = useStore();
  const { modo, alternar } = useTheme();
  const sinLeer = useApi('/admin/notificaciones/no-leidas');
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => { sinLeer.reload(); setMenu(false); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // La API vuelve a validar el rol en cada petición: esta redirección es solo cortesía de interfaz.
  if (!user) return <Navigate to="/login" state={{ from: '/admin' }} replace />;
  if (user.rol !== 'admin') return <Navigate to="/" replace />;

  const oscuro = modo === 'dark';
  const nombre = `${user.nombre || ''} ${user.apellido || ''}`.trim() || 'Administrador';
  const iniciales = (user.nombre || user.email || 'A').slice(0, 2).toUpperCase();
  const buscar = (e) => { e.preventDefault(); nav(`/admin/productos?q=${encodeURIComponent(q.trim())}`); };
  const salir = () => { logout(); nav('/'); };

  return (
    <div className="va">
      <aside className="va-side">
        <Link to="/admin" className="va-side__logo" aria-label="Velora, panel"><Logo size="md" /></Link>
        <nav className="va-nav" aria-label="Panel">
          {LINKS.map(([to, icono, texto]) => (
            <NavLink key={to} to={to ? `/admin/${to}` : '/admin'} end={to === ''}><Icon name={icono} />{texto}</NavLink>
          ))}
        </nav>

        <div className="va-user">
          <button type="button" className="va-user__btn" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
            <span className="va-avatar">{iniciales}</span>
            <span><strong>{nombre}</strong><small>Administrador</small></span>
            <Icon name="chevD" className="va-user__flecha" />
          </button>
          {menu && (
            <div className="va-user__menu">
              <Link to="/shop">Ver la tienda</Link>
              <Link to="/cuenta">Mi cuenta</Link>
            </div>
          )}
        </div>
        <button type="button" className="va-salir" onClick={salir}><Icon name="logout" />Cerrar sesión</button>
      </aside>

      <div className="va-main">
        <header className="va-top">
          <form className="va-search" onSubmit={buscar} role="search">
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en el panel..." aria-label="Buscar productos en el panel" />
          </form>
          <div className="va-top__acciones">
            <button type="button" className="va-icono" onClick={alternar} aria-pressed={oscuro} aria-label={oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'} title={oscuro ? 'Modo claro' : 'Modo oscuro'}>
              <Icon name={oscuro ? 'moon' : 'sun'} />
            </button>
            <Link to="/admin/notificaciones" className="va-icono" aria-label="Notificaciones">
              <Icon name="bell" />{sinLeer.data?.n > 0 && <span className="va-punto" aria-label={`${sinLeer.data.n} sin leer`} />}
            </Link>
          </div>
        </header>
        <section className="va-content">
          <Routes>
            <Route index element={<Dashboard />} />
            <Route path="productos" element={<Products />} />
            <Route path="pedidos" element={<Orders />} />
            <Route path="devoluciones" element={<Returns />} />
            <Route path="usuarios" element={<Users />} />
            <Route path="contenido" element={<Content />} />
            <Route path="base-datos" element={<Database />} />
            <Route path="notificaciones" element={<Notifications />} />
          </Routes>
        </section>
      </div>
    </div>
  );
}
