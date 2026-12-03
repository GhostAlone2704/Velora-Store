import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setToken } from './api';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => leer('user', null));
  const [cart, setCart] = useState(() => leer('carrito', []));
  const [favs, setFavs] = useState([]);

  // ---------- Sesión ----------
  const guardarSesion = ({ token, usuario }) => { setToken(token); localStorage.setItem('user', JSON.stringify(usuario)); setUser(usuario); return usuario; };
  const login = async (email, password) => guardarSesion(await api.post('/auth/login', { email, password }));
  const register = async (datos) => guardarSesion(await api.post('/auth/register', datos));
  const logout = useCallback(() => { setToken(null); localStorage.removeItem('user'); setUser(null); }, []);
  const actualizarUsuario = (u) => { localStorage.setItem('user', JSON.stringify(u)); setUser(u); };

  useEffect(() => { window.addEventListener('auth-expired', logout); return () => window.removeEventListener('auth-expired', logout); }, [logout]);

  // ---------- Favoritos (en la base de datos, requieren sesión) ----------
  useEffect(() => { user ? api.get('/favoritos').then(setFavs).catch(() => setFavs([])) : setFavs([]); }, [user]);
  const toggleFav = async (id) => {
    const { favorito } = await api.post(`/favoritos/${id}`);
    setFavs((f) => (favorito ? [...f, Number(id)] : f.filter((x) => x !== Number(id))));
  };

  // ---------- Carrito (en el navegador hasta que se confirma la compra) ----------
  useEffect(() => localStorage.setItem('carrito', JSON.stringify(cart)), [cart]);
  const addToCart = (p, cantidad = 1, talla = null) => setCart((c) => {
    const i = c.findIndex((x) => x.id === p.id && (x.talla || null) === (talla || null));
    if (i >= 0) return c.map((x, k) => (k === i ? { ...x, cantidad: x.cantidad + cantidad } : x));
    const unit = p.descuento > 0 ? p.precio * (1 - p.descuento / 100) : p.precio;
    return [...c, { id: p.id, nombre: p.nombre, precio: unit, imagen: p.imagen, talla, cantidad }];
  });
  const setQty = (i, q) => setCart((c) => (q < 1 ? c.filter((_, k) => k !== i) : c.map((x, k) => (k === i ? { ...x, cantidad: q } : x))));
  const removeFromCart = (i) => setCart((c) => c.filter((_, k) => k !== i));
  const clearCart = () => setCart([]);

  const value = useMemo(() => ({
    user, login, register, logout, actualizarUsuario,
    favs, toggleFav,
    cart, addToCart, setQty, removeFromCart, clearCart,
    cartCount: cart.reduce((n, x) => n + x.cantidad, 0),
    subtotal: cart.reduce((n, x) => n + x.precio * x.cantidad, 0),
  }), [user, favs, cart]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
