import { useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import { img, precioFinal, useApi } from '../lib.jsx';
import { LineChart, Sparkline, entero, fechaHora, moneda } from './charts.jsx';

const PERIODOS = [[7, 'Últimos 7 días'], [30, 'Últimos 30 días'], [90, 'Últimos 90 días']];
const KPIS = [
  ['ingresos', 'Ingresos totales', 'bag', moneda],
  ['pedidos', 'Pedidos', 'package', entero],
  ['usuarios', 'Usuarios', 'users', entero],
  ['productos', 'Productos activos', 'star', entero],
];
const ACCESOS = [
  ['/admin/productos?nuevo=1', 'package', 'Agregar producto'],
  ['/admin/pedidos', 'cart', 'Gestionar pedidos'],
  ['/admin/usuarios', 'users', 'Ver usuarios'],
  ['/admin/contenido', 'image', 'Editar contenido'],
];
const CLASE_ESTADO = { Completado: 'ok', 'Pendiente de pago': 'warn', 'En proceso': 'warn', Enviado: 'info', Cancelado: 'bad' };

export function Selector({ valor, onChange, opciones, icono, etiqueta }) {
  return (
    <label className="va-select">
      {icono && <Icon name={icono} />}
      <select value={valor} onChange={(e) => onChange(Number(e.target.value))} aria-label={etiqueta}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <Icon name="chevD" className="va-select__flecha" />
    </label>
  );
}

function Delta({ variacion, vs }) {
  if (variacion == null) return <p className="va-kpi__d va-kpi__d--nd">Sin datos previos</p>;
  const sube = Number(variacion) >= 0;
  return <p className={`va-kpi__d ${sube ? 'up' : 'down'}`}><Icon name={sube ? 'arrowUp' : 'arrowDown'} /> {sube ? '+' : ''}{variacion}% <span>vs. {vs}</span></p>;
}

export default function Dashboard() {
  const [dias, setDias] = useState(30);
  const [serie, setSerie] = useState(30);
  const r = useApi(`/admin/panel?dias=${dias}&serie=${serie}`);
  const d = r.data;
  const vs = dias === 30 ? 'mes anterior' : 'periodo anterior';

  return (
    <>
      <div className="va-head">
        <div><h1>Dashboard</h1><p>Resumen general de tu tienda Velora.</p></div>
        <Selector valor={dias} onChange={(v) => { setDias(v); setSerie(v); }} opciones={PERIODOS} icono="calendar" etiqueta="Período" />
      </div>

      {r.error && <Alert variant="danger">No se pudo cargar el panel: {r.error}</Alert>}
      {!d && !r.error && <div className="text-center py-5"><Spinner variant="warning" /></div>}

      {d && (
        <>
          <section className="va-kpis" aria-label="Indicadores">
            {KPIS.map(([clave, titulo, icono, formato]) => {
              const k = d.kpis[clave];
              return (
                <article key={clave} className="va-card va-kpi">
                  <span className="va-kpi__icono"><Icon name={icono} /></span>
                  <div><p className="va-kpi__t">{titulo}</p><p className="va-kpi__v">{formato(k.valor)}</p><Delta variacion={k.variacion} vs={vs} /></div>
                  <Sparkline datos={k.serie} />
                </article>
              );
            })}
          </section>

          <div className="va-row va-row--a">
            <section className="va-card">
              <div className="va-card__head">
                <div className="va-card__tit"><Icon name="chart" /><div><h2>Ventas</h2><p>Evolución de tus ventas en los últimos {serie} días.</p></div></div>
                <Selector valor={serie} onChange={setSerie} opciones={[[7, '7 días'], [30, '30 días'], [90, '90 días']]} etiqueta="Rango del gráfico" />
              </div>
              <LineChart datos={d.ventas} />
            </section>

            <section className="va-card">
              <div className="va-card__head">
                <div className="va-card__tit"><Icon name="cart" /><h2>Pedidos recientes</h2></div>
                <Link to="/admin/pedidos" className="va-vermas">Ver todos <Icon name="arrow" /></Link>
              </div>
              {d.recientes.length === 0 ? <p className="va-vacio">Aún no hay pedidos.</p> : (
                <ul className="va-pedidos">
                  {d.recientes.map((o) => (
                    <li key={o.id}>
                      <img src={img(o.imagen)} alt="" loading="lazy" />
                      <div><strong>#{o.numero}</strong><span>{fechaHora(o.fecha)}</span></div>
                      <span className={`va-pill va-pill--${CLASE_ESTADO[o.estado] || 'info'}`}>{o.estado}</span>
                      <b>{moneda(o.total)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="va-row va-row--b">
            <section className="va-card">
              <div className="va-card__head">
                <div className="va-card__tit"><Icon name="shirt" /><div><h2>Productos más vendidos</h2><p>Tus productos estrella de los últimos {dias} días.</p></div></div>
                <Link to="/admin/productos" className="va-vermas">Ver catálogo <Icon name="arrow" /></Link>
              </div>
              <ul className="va-masv">
                {d.masVendidos.map((p, k) => (
                  <li key={p.id}>
                    <div className="va-masv__img">
                      <img src={img(p.imagen)} alt="" loading="lazy" />
                      {k < 3 && p.vendidos > 0 && <span className={`va-corona va-corona--${k + 1}`} title={`Puesto ${k + 1}`}><Icon name="crown" /></span>}
                    </div>
                    <strong>{p.nombre}</strong>
                    <span>{moneda(precioFinal(p))}</span>
                    <small>{p.vendidos > 0 ? `${p.vendidos} vendidos` : 'Sin ventas aún'}</small>
                  </li>
                ))}
              </ul>
            </section>

            <section className="va-card">
              <div className="va-card__head"><div className="va-card__tit"><Icon name="zap" /><h2>Accesos rápidos</h2></div></div>
              <div className="va-accesos">
                {ACCESOS.map(([to, icono, texto]) => <Link key={texto} to={to}><Icon name={icono} />{texto}</Link>)}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
