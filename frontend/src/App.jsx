import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import Product from './pages/Product.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Auth from './pages/Auth.jsx';
import Account from './pages/Account.jsx';
import Boleta from './pages/Boleta.jsx';
import Pago from './pages/Pago.jsx';
import Devolucion from './pages/Devolucion.jsx';
import Favorites from './pages/Favorites.jsx';

// El panel de administración se descarga solo cuando alguien entra a /admin
const Admin = lazy(() => import('./admin/AdminLayout.jsx'));

const Repartidor = lazy(() => import('./repartidor/RepartidorLayout.jsx'));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<Layout />}>
          <Route path="shop" element={<Shop />} />
          <Route path="producto/:id" element={<Product />} />
          <Route path="carrito" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="login" element={<Auth modo="login" />} />
          <Route path="registro" element={<Auth modo="registro" />} />
          <Route path="cuenta" element={<Account />} />
          <Route path="pago/:id" element={<Pago />} />
          <Route path="devolucion/:id" element={<Devolucion />} />
          <Route path="boleta/:id" element={<Boleta />} />
          <Route path="favoritos" element={<Favorites />} />
        </Route>
        <Route path="admin/*" element={<Admin />} />
        <Route path="repartidor/*" element={<Repartidor />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
