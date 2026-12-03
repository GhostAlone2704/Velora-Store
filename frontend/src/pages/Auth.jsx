import { useState } from 'react';
import { Alert, Button, Container, Form } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';

/** Login y registro en un solo componente (antes: login.html + register.html + 4 archivos más). */
export default function Auth({ modo }) {
  const registro = modo === 'registro';
  const { login, register } = useStore();
  const nav = useNavigate();
  const { state } = useLocation();
  const [f, setF] = useState({ nombre: '', apellido: '', telefono: '', email: '', password: '', confirmar: '' });
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    setError('');
    if (registro && f.password !== f.confirmar) return setError('Las contraseñas no coinciden.');
    setCargando(true);
    try {
      const u = registro ? await register({ nombre: f.nombre, apellido: f.apellido, telefono: f.telefono, email: f.email, password: f.password }) : await login(f.email, f.password);
      const inicio = u.rol === 'admin' ? '/admin' : u.rol === 'repartidor' ? '/repartidor' : '/';
      nav(state?.from || inicio, { replace: true });
    } catch (err) { setError(err.message); } finally { setCargando(false); }
  };

  return (
    <div className="auth-bg d-flex align-items-center py-5">
      <Container style={{ maxWidth: 440 }}>
        <div className="stat-card p-4" data-bs-theme="dark" style={{ background: 'rgba(20,20,20,.92)' }}>
          <h2 className="text-center mb-4">{registro ? 'Crear cuenta' : 'Iniciar sesión'}</h2>
          <Form onSubmit={enviar}>
            {registro && <>
              <Form.Control className="mb-3" required placeholder="Nombre" value={f.nombre} onChange={set('nombre')} />
              <Form.Control className="mb-3" placeholder="Apellido" value={f.apellido} onChange={set('apellido')} />
              <Form.Control className="mb-3" placeholder="Teléfono" value={f.telefono} onChange={set('telefono')} />
            </>}
            <Form.Control className="mb-3" required type="email" placeholder="Correo electrónico" value={f.email} onChange={set('email')} />
            <Form.Control className="mb-3" required type="password" minLength={registro ? 6 : undefined} placeholder="Contraseña" value={f.password} onChange={set('password')} />
            {registro && <Form.Control className="mb-3" required type="password" placeholder="Confirmar contraseña" value={f.confirmar} onChange={set('confirmar')} />}
            {error && <Alert variant="danger" className="py-2">{error}</Alert>}
            <Button type="submit" variant="gold" className="w-100" disabled={cargando}>{cargando ? 'Un momento…' : registro ? 'Registrarme' : 'Ingresar'}</Button>
          </Form>
          <p className="text-center small mt-3 mb-0">
            {registro ? <>¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></> : <>¿Aún no tienes cuenta? <Link to="/registro">Regístrate</Link></>}
          </p>
        </div>
      </Container>
    </div>
  );
}
