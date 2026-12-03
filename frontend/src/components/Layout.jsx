import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';
import { useTheme } from '../theme.jsx';
import Icon from './Icons.jsx';
import LampCord from './LampCord.jsx';
import Logo from './Logo.jsx';

/** Cabecera del diseño Velora: logo, navegación, búsqueda, favoritos, cuenta, bolsa y modo claro/oscuro. */
function Header() {
  const { user, cartCount, favs } = useStore();
  const { modo, alternar } = useTheme();
  const [menu, setMenu] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [q, setQ] = useState('');
  const campo = useRef(null);
  const nav = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => { if (buscando) campo.current?.focus(); }, [buscando]);

  const buscar = (e) => {
    e.preventDefault();
    nav(`/shop?q=${encodeURIComponent(q.trim())}`);
    setBuscando(false);
  };
  const oscuro = modo === 'dark';

  return (
    <header className="vh">
      <div className="vh__in">
        <Link to="/" className="vh__logo" aria-label="Velora, inicio"><Logo size="sm" inline /></Link>

        <nav className={`vh__nav ${menu ? 'open' : ''}`} aria-label="Principal">
          <NavLink to="/" end>Inicio</NavLink>
          <NavLink to="/shop">Tienda</NavLink>
          <Link to="/#lookbook">Lookbook</Link>
          <Link to="/#nosotros">Nosotros</Link>
          <Link to="/#contacto">Contacto</Link>
          {user?.rol === 'admin' && <Link to="/admin">Admin</Link>}
          {user?.rol === 'repartidor' && <Link to="/repartidor">Entregas</Link>}
        </nav>

        <div className="vh__icons">
          <form className={`vh__search ${buscando ? 'open' : ''}`} onSubmit={buscar} role="search">
            <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar productos…" aria-label="Buscar productos"
                   tabIndex={buscando ? 0 : -1} onKeyDown={(e) => e.key === 'Escape' && setBuscando(false)} />
          </form>
          <button type="button" className="vh__btn" onClick={() => setBuscando((b) => !b)} aria-label="Buscar" aria-expanded={buscando}><Icon name="search" /></button>
          <Link to="/favoritos" className="vh__btn" aria-label="Favoritos"><Icon name="heart" />{favs.length > 0 && <span className="vh__badge">{favs.length}</span>}</Link>
          <Link to={user ? '/cuenta' : '/login'} className="vh__btn" aria-label={user ? 'Mi cuenta' : 'Ingresar'}><Icon name="user" /></Link>
          <Link to="/carrito" className="vh__btn" aria-label={`Carrito, ${cartCount} artículos`}><Icon name="bag" /><span className="vh__badge">{cartCount}</span></Link>
          <button type="button" className="vh__btn vh__burger" onClick={() => setMenu((m) => !m)} aria-label="Menú" aria-expanded={menu}><Icon name={menu ? 'x' : 'menu'} /></button>
        </div>
      </div>
      <LampCord oscuro={oscuro} onTirar={alternar} />
    </header>
  );
}

export default function Layout() {
  const { data: cfg } = useApi('/config-tienda');
  return (
    <>
      <Header />
      <main><Outlet /></main>
      <footer className="vf">
        <div className="vf__in">
          <Logo size="sm" inline />
          <p className="mb-0">© {new Date().getFullYear()} {cfg?.nombreTienda || 'Velora'}. Todos los derechos reservados.</p>
          <div>
            {cfg?.whatsapp && <a href={`https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}`}>WhatsApp</a>}
            {cfg?.instagram && <a href={cfg.instagram}>Instagram</a>}
            {cfg?.facebook && <a href={cfg.facebook}>Facebook</a>}
          </div>
        </div>
      </footer>
    </>
  );
}
