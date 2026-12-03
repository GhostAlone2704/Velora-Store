import { useEffect, useState } from 'react';
import { Button, Modal, Table } from 'react-bootstrap';
import { api } from '../api.js';
import Icon from '../components/Icons.jsx';
import { Async, useApi } from '../lib.jsx';

const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-PE') : '');

/** Estado de las bases en la nube, sus fragmentos y la verificación de completitud / reconstrucción. */
export default function Database() {
  const r = useApi('/admin/db/estado');
  const [modal, setModal] = useState(null);   // null | { cargando } | { checks } | { error }

  // Se refresca solo cada 30 s para ver si una base se cae durante la demo
  useEffect(() => { const t = setInterval(r.reload, 30000); return () => clearInterval(t); }, [r.reload]);

  const verificar = async () => {
    setModal({ cargando: true });
    try { setModal({ checks: await api.get('/admin/db/verificar') }); } catch (e) { setModal({ error: e.message }); }
  };

  return (
    <>
      <div className="va-db-top">
        <div>
          <h2>Base de datos</h2>
          <p className="text-secondary mb-0">Conexión con las bases en la nube y estado de la fragmentación.</p>
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-light" onClick={r.reload} disabled={r.loading}>Actualizar</Button>
          <Button variant="gold" onClick={verificar}>Verificar fragmentación</Button>
        </div>
      </div>

      <Async state={r}>{(d) => {
        const ok = d.bases.filter((b) => b.conectada).length;
        return (
          <>
            <p className={`va-db-resumen ${ok === d.bases.length ? 'ok' : 'mal'}`}>
              <span className="va-dot" /> {ok} de {d.bases.length} bases conectadas <small>· última comprobación {hora(d.hora)}</small>
            </p>
            <div className="va-db-grid">
              {d.bases.map((b) => (
                <article key={b.nombre} className="va-card">
                  <div className="va-card__head">
                    <div>
                      <h3 className="va-db-tit">{b.proveedor} <small>· {b.nombre}</small></h3>
                      <p className="small text-secondary mb-0">{b.descripcion}</p>
                    </div>
                    <span className={`va-pill ${b.conectada ? 'ok' : 'mal'}`}><span className="va-dot" />{b.conectada ? 'Conectada' : 'Sin conexión'}</span>
                  </div>

                  <dl className="va-db-dl">
                    <dt>Motor</dt><dd>{b.motor || '—'}</dd>
                    <dt>Base</dt><dd>{b.baseDatos || '—'}</dd>
                    <dt>Servidor</dt><dd>{b.host}</dd>
                    <dt>Latencia</dt><dd>{b.latenciaMs != null ? `${b.latenciaMs} ms` : '—'}</dd>
                    <dt>Migración</dt><dd>{b.migracion || '—'}</dd>
                    <dt>Conexiones</dt><dd>{b.pool.total != null ? `${b.pool.activas} activas · ${b.pool.libres} libres (máx. ${b.pool.max})` : `máx. ${b.pool.max ?? '—'}`}</dd>
                  </dl>
                  {b.error && <p className="va-db-error">{b.error}</p>}

                  {b.fragmentos && (
                    <div style={{ overflowX: 'auto' }}>
                      <Table size="sm" className="align-middle mb-0">
                        <thead><tr><th>Fragmento</th><th>Tipo</th><th>Criterio</th><th className="text-end">Filas</th></tr></thead>
                        <tbody>{b.fragmentos.map((f) => (
                          <tr key={f.nombre}><td><code>{f.nombre}</code></td><td className="text-capitalize">{f.tipo}</td><td className="small">{f.criterio}</td><td className="text-end">{f.filas >= 0 ? f.filas : '—'}</td></tr>))}</tbody>
                      </Table>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        );
      }}</Async>

      <Modal show={!!modal} onHide={() => setModal(null)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Verificación de la fragmentación</Modal.Title></Modal.Header>
        <Modal.Body>
          {modal?.cargando && <p className="text-secondary mb-0">Ejecutando consultas en las bases…</p>}
          {modal?.error && <p className="va-db-error">{modal.error}</p>}
          {modal?.checks && modal.checks.map((c) => (
            <div key={c.titulo} className={`va-check ${c.ok ? 'ok' : 'mal'}`}>
              <p className="va-check__t"><span className="va-dot" />{c.titulo} <strong>{c.ok ? 'Correcto' : 'Falla'}</strong></p>
              <p className="small text-secondary mb-1">{c.detalle}</p>
              <pre className="va-check__sql">{c.sql}</pre>
            </div>))}
        </Modal.Body>
        <Modal.Footer><Button variant="outline-light" onClick={() => setModal(null)}>Cerrar</Button></Modal.Footer>
      </Modal>
    </>
  );
}
