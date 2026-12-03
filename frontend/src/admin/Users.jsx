import { useState } from 'react';
import { Alert, Badge, Button, Form, Modal, Table } from 'react-bootstrap';
import { api } from '../api.js';
import { descargarCsv } from '../csv.js';
import { Async, fecha, useApi } from '../lib.jsx';

const COLUMNAS = [['ID', (u) => u.id], ['Nombre', (u) => u.nombre], ['Apellido', (u) => u.apellido], ['Teléfono', (u) => u.telefono], ['Email', (u) => u.email], ['Rol', (u) => u.rol], ['Último acceso', (u) => fecha(u.ultimoAcceso)]];   // sin contraseñas ni hashes

function Formulario({ inicial, onClose, onSaved }) {
  const [u, setU] = useState({ ...inicial, password: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setU((s) => ({ ...s, [k]: e.target.value }));
  const guardar = async () => {
    try { u.id ? await api.put(`/admin/usuarios/${u.id}`, u) : await api.post('/admin/usuarios', u); onSaved(); } catch (e) { setError(e.message); }
  };
  return (
    <Modal show onHide={onClose}>
      <Modal.Header closeButton><Modal.Title>{u.id ? 'Editar usuario' : 'Crear usuario'}</Modal.Title></Modal.Header>
      <Modal.Body className="d-grid gap-3">
        <Form.Control placeholder="Nombre" value={u.nombre} onChange={set('nombre')} />
        <Form.Control placeholder="Apellido" value={u.apellido} onChange={set('apellido')} />
        <Form.Control placeholder="Teléfono" value={u.telefono} onChange={set('telefono')} />
        <Form.Control type="email" placeholder="Correo" value={u.email} onChange={set('email')} />
        <Form.Control type="password" placeholder={u.id ? 'Nueva contraseña (vacío = no cambiar)' : 'Contraseña (mín. 6)'} value={u.password} onChange={set('password')} />
        <Form.Select value={u.rol} onChange={set('rol')}><option value="user">Usuario</option><option value="admin">Administrador</option><option value="repartidor">Repartidor</option></Form.Select>
        {error && <Alert variant="danger" className="py-2 mb-0">{error}</Alert>}
      </Modal.Body>
      <Modal.Footer><Button variant="outline-light" onClick={onClose}>Cancelar</Button><Button variant="gold" onClick={guardar}>Guardar</Button></Modal.Footer>
    </Modal>
  );
}

export default function Users() {
  const r = useApi('/admin/usuarios');
  const [edit, setEdit] = useState(null);
  const borrar = async (u) => { if (confirm(`¿Eliminar a ${u.email}?`)) { await api.del(`/admin/usuarios/${u.id}`).catch((e) => alert(e.message)); r.reload(); } };
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4"><div><h2 className="mb-0">Usuarios</h2><p className="text-secondary mb-0">Las contraseñas se guardan cifradas (BCrypt).</p></div><div className="d-flex gap-2"><Button variant="outline-light" disabled={!r.data?.length} onClick={() => descargarCsv('usuarios', COLUMNAS, r.data)}>Exportar CSV</Button><Button variant="gold" onClick={() => setEdit({ nombre: '', apellido: '', telefono: '', email: '', rol: 'user' })}>+ Crear usuario</Button></div></div>
      <Async state={r}>{(lista) => (
        <Table responsive hover className="align-middle">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Teléfono</th><th>Rol</th><th>Último acceso</th><th></th></tr></thead>
          <tbody>{lista.map((u) => (
            <tr key={u.id}><td>{u.nombre} {u.apellido}</td><td>{u.email}</td><td>{u.telefono}</td><td><Badge bg={u.rol === 'admin' ? 'warning' : u.rol === 'repartidor' ? 'info' : 'secondary'} text={u.rol === 'admin' ? 'dark' : undefined}>{u.rol}</Badge></td><td className="small">{fecha(u.ultimoAcceso)}</td>
              <td className="text-end text-nowrap"><Button size="sm" variant="outline-light" className="me-2" onClick={() => setEdit(u)}>Editar</Button><Button size="sm" variant="outline-danger" onClick={() => borrar(u)}>Eliminar</Button></td></tr>))}</tbody>
        </Table>
      )}</Async>
      {edit && <Formulario inicial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); r.reload(); }} />}
    </>
  );
}
