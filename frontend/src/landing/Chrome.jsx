import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import { useApi } from '../lib.jsx';
import { useStore } from '../store.jsx';
import Logo from '../components/Logo.jsx';
import { BRAND } from './assets.js';

/**
 * Header: oculto durante la intro → franja grande color arena con el logo grande al llegar al hero →
 * barra delgada crema al seguir bajando (igual que en el video).
 */
export function Header({ introRef }) {
  const { user, cartCount } = useStore();
  const [estado, setEstado] = useState('hidden');

  useEffect(() => {
    const calcular = () => {
      const fin = introRef.current ? introRef.current.offsetHeight : 0;
      const y = window.scrollY;
      const vh = window.innerHeight;
      setEstado(y < fin - vh * 0.6 ? 'hidden' : y < fin + vh * 0.25 ? 'tall' : 'compact');
    };
    calcular();
    window.addEventListener('scroll', calcular, { passive: true });
    window.addEventListener('resize', calcular);
    return () => { window.removeEventListener('scroll', calcular); window.removeEventListener('resize', calcular); };
  }, [introRef]);

  return (
    <header className="vl-header" data-state={estado}>
      <Link to="/" className="vl-header__logo"><Logo size={estado === 'tall' ? 'md' : 'sm'} /></Link>
      <nav className="vl-nav" aria-label="Principal">
        <Link to="/shop">Catálogo</Link>
        <a href="#nosotros" className="vl-nav__opt">About us</a>
        <a href="#lookbook" className="vl-nav__opt">Lookbook</a>
        {user?.rol === 'admin' && <Link to="/admin">Admin</Link>}
        <Link to={user ? '/cuenta' : '/registro'}>{user ? 'Mi cuenta' : 'Registrarse'}</Link>
        <Link to="/carrito" className="vl-cart" aria-label="Carrito">
          <Icon name="cart" />{cartCount > 0 && <span className="vl-cart__n">{cartCount}</span>}
        </Link>
      </nav>
    </header>
  );
}

export function Footer() {
  const { data: cfg } = useApi('/config-tienda');
  const [enviado, setEnviado] = useState(false);
  return (
    <footer className="vl-footer" id="contacto">
      <div className="vl-footer__grid">
        <Link to="/" aria-label="Inicio"><Logo size="md" /></Link>
        <div>
          <h4>Explora</h4>
          <ul>
            <li><Link to="/shop?categoria=mujer">Mujer</Link></li>
            <li><Link to="/shop?categoria=hombre">Hombre</Link></li>
            <li><a href="#lookbook">Lookbook</a></li>
          </ul>
        </div>
        <div>
          <h4>Información</h4>
          <ul>
            <li><a href="#nosotros">Nosotros</a></li>
            <li><a href="#contacto">Contacto</a></li>
            <li className="vl-muted">Preguntas frecuentes</li>
            {cfg?.whatsapp && <li><a href={`https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}`}>WhatsApp</a></li>}
            {cfg?.instagram && <li><a href={cfg.instagram}>Instagram</a></li>}
            {cfg?.facebook && <li><a href={cfg.facebook}>Facebook</a></li>}
          </ul>
        </div>
        <div>
          <h4>Suscríbete</h4>
          <p>Recibe nuestras novedades</p>
          {enviado ? <p className="vl-thanks">¡Gracias por suscribirte!</p> : (
            <form onSubmit={(e) => { e.preventDefault(); setEnviado(true); }}>
              <label className="vl-sr" htmlFor="vl-mail">Correo electrónico</label>
              <div className="vl-sub">
                <input id="vl-mail" type="email" required placeholder="tu@correo.com" />
                <button type="submit" aria-label="Suscribirme"><Icon name="arrow" /></button>
              </div>
            </form>
          )}
        </div>
      </div>
      <p className="vl-footer__legal">{BRAND.nombre.charAt(0) + BRAND.nombre.slice(1).toLowerCase()}. Todos los derechos reservados.</p>
    </footer>
  );
}
