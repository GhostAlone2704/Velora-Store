import { TIPOS } from '../tipos.js';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap';
import { api } from '../api.js';
import { descargarCsv } from '../csv.js';
import { Async, cap, img, money, useApi } from '../lib.jsx';
import { etiquetaTipo } from '../tipos.js';

const COLUMNAS = [['ID', (p) => p.id], ['Nombre', (p) => p.nombre], ['Género', (p) => p.categoria], ['Tipo', (p) => etiquetaTipo(p.tipo)], ['Precio', (p) => p.precio], ['Descuento %', (p) => p.descuento], ['Stock', (p) => p.stock], ['Tallas', (p) => (p.tallas || []).join(' ')]];

const VACIO = { nombre: '', categoria: 'hombre', tipo: 'camiseta', precio: 0, stock: 0, descuento: 0, colorPrincipal: '', material: '', diseno: '', cuidados: '', descripcion: '', imagen: '', galeria: [], tallas: [], nuevo: false, destacado: false, activo: true };

/** Definido FUERA de Formulario: si se declarara dentro, React lo remontaría en cada tecla y el campo perdería el foco. */
const Campo = ({ p, set, k, label, type = 'text', as, rows, md = 6, ro, valor }) => <Col md={md}><Form.Label className="small mb-1">{label}</Form.Label><Form.Control as={as} rows={rows} type={type} readOnly={ro} value={valor ?? p[k] ?? ''} onChange={set(k)} /></Col>;

function Formulario({ inicial, onClose, onSaved }) {
  const [p, setP] = useState({ ...inicial, galeria: (inicial.galeria || []).join('\n'), tallas: (inicial.tallas || []).join(', ') });
  const [error, setError] = useState('');
  const set = (k) => (e) => setP((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const lista = (t, sep) => t.split(sep).map((x) => x.trim()).filter(Boolean);
  const tallasLista = [...new Set(lista(p.tallas, ',').map((t) => t.toUpperCase()))];
  const tieneTallas = tallasLista.length > 0;
  const stockDe = (t) => Number(p.stockTallas?.[t] ?? 0);
  const suma = tallasLista.reduce((n, t) => n + stockDe(t), 0);
  const setTalla = (t) => (e) => setP((s) => ({ ...s, stockTallas: { ...(s.stockTallas || {}), [t]: Math.max(0, Number(e.target.value) || 0) } }));

  const guardar = async () => {
    const body = { ...p, precio: Number(p.precio), stock: tieneTallas ? suma : Number(p.stock), descuento: Number(p.descuento), galeria: lista(p.galeria, '\n'), tallas: tallasLista, stockTallas: Object.fromEntries(tallasLista.map((t) => [t, stockDe(t)])) };
    try { p.id ? await api.put(`/admin/productos/${p.id}`, body) : await api.post('/admin/productos', body); onSaved(); } catch (e) { setError(e.message); }
  };

  return (
    <Modal show onHide={onClose} size="lg" scrollable>
      <Modal.Header closeButton><Modal.Title>{p.id ? 'Editar producto' : 'Crear producto'}</Modal.Title></Modal.Header>
      <Modal.Body>
        <Row className="g-3">
          <Campo p={p} set={set} k="nombre" label="Nombre" />
          <Col md={6}><Form.Label className="small mb-1">Género / categoría</Form.Label><Form.Control list="cats" value={p.categoria} onChange={set('categoria')} /><datalist id="cats"><option value="hombre" /><option value="mujer" /></datalist></Col>
          <Col md={6}><Form.Label className="small mb-1">Tipo de prenda</Form.Label><Form.Select value={p.tipo || 'accesorio'} onChange={set('tipo')}>{TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Form.Select></Col>
          <Campo p={p} set={set} k="precio" label="Precio (S/)" type="number" md={3} /><Campo p={p} set={set} k="stock" label={tieneTallas ? 'Stock total (suma)' : 'Stock'} type="number" md={3} ro={tieneTallas} valor={tieneTallas ? suma : undefined} /><Campo p={p} set={set} k="descuento" label="Descuento %" type="number" md={3} /><Campo p={p} set={set} k="colorPrincipal" label="Color principal" md={3} />
          <Campo p={p} set={set} k="imagen" label="Imagen principal (ruta o URL)" md={12} />
          <Campo p={p} set={set} k="galeria" label="Galería (una ruta/URL por línea)" as="textarea" rows={3} md={12} />
          <Campo p={p} set={set} k="tallas" label="Tallas (separadas por coma: S, M, L)" md={12} />
          {tieneTallas && (
            <Col xs={12}>
              <Form.Label className="small mb-1">Stock por talla</Form.Label>
              <div className="d-flex gap-3 flex-wrap">
                {tallasLista.map((t) => (
                  <div key={t} style={{ width: 84 }}>
                    <div className="small text-secondary text-center">{t}</div>
                    <Form.Control type="number" min={0} value={stockDe(t)} onChange={setTalla(t)} aria-label={`Stock talla ${t}`} />
                  </div>))}
              </div>
            </Col>)}
          <Campo p={p} set={set} k="descripcion" label="Descripción" as="textarea" rows={2} md={12} />
          <Campo p={p} set={set} k="material" label="Material" /><Campo p={p} set={set} k="diseno" label="Diseño" /><Campo p={p} set={set} k="cuidados" label="Cuidados" md={12} />
          <Col xs={12} className="d-flex gap-4">
            {[['nuevo', 'Nuevo'], ['destacado', 'Destacado'], ['activo', 'Visible en la tienda']].map(([k, l]) => <Form.Check key={k} type="switch" id={k} label={l} checked={!!p[k]} onChange={set(k)} />)}
          </Col>
        </Row>
        {error && <Alert variant="danger" className="mt-3 py-2">{error}</Alert>}
      </Modal.Body>
      <Modal.Footer><Button variant="outline-light" onClick={onClose}>Cancelar</Button><Button variant="gold" onClick={guardar}>Guardar</Button></Modal.Footer>
    </Modal>
  );
}

export default function Products() {
  const r = useApi('/admin/productos');
  const [edit, setEdit] = useState(null);
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') || '').trim().toLowerCase();
  const visible = (p) => !q || p.nombre.toLowerCase().includes(q) || p.categoria.includes(q);
  const quitarFiltro = () => { const n = new URLSearchParams(params); n.delete('q'); setParams(n); };
  useEffect(() => {
    if (params.get('nuevo')) { setEdit(VACIO); const n = new URLSearchParams(params); n.delete('nuevo'); setParams(n, { replace: true }); }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  const borrar = async (p) => { if (confirm(`¿Eliminar "${p.nombre}"?`)) { await api.del(`/admin/productos/${p.id}`).catch((e) => alert(e.message)); r.reload(); } };
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-4"><div><h2 className="mb-0">Productos</h2><p className="text-secondary mb-0">Catálogo almacenado en Supabase.</p></div><div className="d-flex gap-2"><Button variant="outline-light" disabled={!r.data?.length} onClick={() => descargarCsv('productos', COLUMNAS, r.data)}>Exportar CSV</Button><Button variant="gold" onClick={() => setEdit(VACIO)}>+ Crear producto</Button></div></div>
      {q && <p className="small text-secondary">Filtrando por “{params.get('q')}” <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={quitarFiltro}>quitar</button></p>}
      <Async state={r}>{(lista) => (
        <Table responsive hover className="align-middle">
          <thead><tr><th></th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Estado</th><th></th></tr></thead>
          <tbody>{lista.filter(visible).map((p) => (
            <tr key={p.id}>
              <td><img src={img(p.imagen)} alt="" style={{ width: 44, height: 56, objectFit: 'cover', borderRadius: 6 }} /></td>
              <td>{p.nombre}</td><td>{cap(p.categoria)}</td>
              <td>{money(p.precio)}{p.descuento > 0 && <Badge bg="danger" className="ms-2">-{p.descuento}%</Badge>}</td>
              <td className={p.stock < 5 ? 'text-warning' : ''}>{p.stock}{p.tallas.length > 0 && <div className="small text-secondary">{p.tallas.map((t) => `${t}:${p.stockTallas?.[t] ?? 0}`).join(' · ')}</div>}</td>
              <td>{p.activo ? <Badge bg="success">Visible</Badge> : <Badge bg="secondary">Oculto</Badge>}</td>
              <td className="text-end text-nowrap"><Button size="sm" variant="outline-light" className="me-2" onClick={() => setEdit(p)}>Editar</Button><Button size="sm" variant="outline-danger" onClick={() => borrar(p)}>Eliminar</Button></td>
            </tr>))}</tbody>
        </Table>
      )}</Async>
      {edit && <Formulario inicial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); r.reload(); }} />}
    </>
  );
}
