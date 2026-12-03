import { useEffect, useMemo, useState } from 'react';
import { Offcanvas } from 'react-bootstrap';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icons.jsx';
import { Boton, T, useContenido, useContenidoActivo, useEditando } from '../content/ContentProvider.jsx';
import { Async, cap, precioFinal, useApi } from '../lib.jsx';
import { TIPOS } from '../tipos.js';
import '../shop/shop.css';
import Benefits from '../shop/Benefits.jsx';
import CatalogCard from '../shop/CatalogCard.jsx';
import { claveColor } from '../shop/colors.js';
import Filters from '../shop/Filters.jsx';
import ShopHero from '../shop/ShopHero.jsx';

const POR_PAGINA = 12;
const VACIO = { tipos: [], categorias: [], tallas: [], colores: [], precios: [] };
const ORDEN_TALLAS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL'];
const RANGOS = [
  ['a', 'S/ 0 – S/ 150', (x) => x <= 150],
  ['b', 'S/ 150 – S/ 300', (x) => x > 150 && x <= 300],
  ['c', 'Más de S/ 300', (x) => x > 300],
];
const ORDENES = {   // clave del texto + función de orden
  recientes: ['orden.recientes', (a, b) => b.id - a.id],
  precioAsc: ['orden.precioAsc', (a, b) => precioFinal(a) - precioFinal(b)],
  precioDesc: ['orden.precioDesc', (a, b) => precioFinal(b) - precioFinal(a)],
  nombre: ['orden.nombre', (a, b) => a.nombre.localeCompare(b.nombre)],
};
const posTalla = (t) => (ORDEN_TALLAS.includes(t) ? ORDEN_TALLAS.indexOf(t) : 99);

export default function Shop() {
  useContenidoActivo();                 // mantiene los textos al día mientras el catálogo está abierto
  const { t } = useContenido();
  const editando = useEditando();
  const productos = useApi('/productos');
  const [params, setParams] = useSearchParams();
  const catParam = params.get('categoria');
  const tipoParam = params.get('tipo');
  const q = (params.get('q') || '').trim().toLowerCase();

  const inicial = () => ({ ...VACIO, categorias: catParam ? [catParam] : [], tipos: tipoParam ? [tipoParam] : [] });
  const [aplicados, setAplicados] = useState(inicial);   // filtros en vigor
  const [borrador, setBorrador] = useState(inicial);     // lo que el cliente va marcando
  const [orden, setOrden] = useState('recientes');
  const [pagina, setPagina] = useState(1);
  const [panel, setPanel] = useState(false);

  // Llegar con /shop?categoria=mujer (desde la landing) marca esa categoría
  useEffect(() => { const b = inicial(); setAplicados(b); setBorrador(b); setPagina(1); }, [catParam, tipoParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const lista = productos.data || [];

  // Opciones de filtro con su cantidad, calculadas a partir de los productos reales
  const datos = useMemo(() => {
    const cuenta = (clave) => lista.reduce((m, p) => m.set(clave(p), (m.get(clave(p)) || 0) + 1), new Map());
    const cats = cuenta((p) => p.categoria);
    const tip = cuenta((p) => p.tipo);
    const tallas = new Map();
    lista.forEach((p) => p.tallas.forEach((t) => tallas.set(t, (tallas.get(t) || 0) + 1)));
    const colores = new Map();
    lista.forEach((p) => p.colorPrincipal && colores.set(claveColor(p.colorPrincipal), p.colorPrincipal));
    return {
      tipos: TIPOS.filter(([v]) => tip.has(v)).map(([valor, etiqueta]) => ({ valor, etiqueta, n: tip.get(valor) })),
      categorias: [...cats].map(([valor, n]) => ({ valor, etiqueta: cap(valor), n })),
      tallas: [...tallas].sort((a, b) => posTalla(a[0]) - posTalla(b[0]) || a[0].localeCompare(b[0])).map(([valor, n]) => ({ valor, etiqueta: valor, n })),
      colores: [...colores].map(([valor, etiqueta]) => ({ valor, etiqueta })),
      precios: RANGOS.map(([valor, etiqueta]) => ({ valor, etiqueta })),
    };
  }, [lista]);

  // Dentro de un grupo se suman opciones (O); entre grupos se exigen todos (Y)
  const visibles = useMemo(() => lista.filter((p) =>
    (!q || p.nombre.toLowerCase().includes(q) || (p.descripcion || '').toLowerCase().includes(q)) &&
    (!aplicados.tipos.length || aplicados.tipos.includes(p.tipo)) &&
    (!aplicados.categorias.length || aplicados.categorias.includes(p.categoria)) &&
    (!aplicados.tallas.length || p.tallas.some((t) => aplicados.tallas.includes(t))) &&
    (!aplicados.colores.length || aplicados.colores.includes(claveColor(p.colorPrincipal))) &&
    (!aplicados.precios.length || RANGOS.some(([id, , ok]) => aplicados.precios.includes(id) && ok(precioFinal(p)))),
  ).sort(ORDENES[orden][1]), [lista, q, aplicados, orden]);

  const paginas = Math.max(1, Math.ceil(visibles.length / POR_PAGINA));
  const actual = Math.min(pagina, paginas);
  const desde = (actual - 1) * POR_PAGINA;
  const pagVisible = visibles.slice(desde, desde + POR_PAGINA);

  const aplicar = () => { setAplicados(borrador); setPagina(1); setPanel(false); };
  const limpiar = () => { setAplicados(VACIO); setBorrador(VACIO); setPagina(1); if (catParam || tipoParam) { const p = new URLSearchParams(params); p.delete('categoria'); p.delete('tipo'); setParams(p); } };
  const quitarBusqueda = () => { const p = new URLSearchParams(params); p.delete('q'); setParams(p); };
  const panelFiltros = <Filters datos={datos} borrador={borrador} setBorrador={setBorrador} aplicar={aplicar} limpiar={limpiar} />;

  return (
    <>
      <ShopHero />
      <section className="vc-wrap" id="catalogo">
        <aside className="vc-filters" aria-label="Filtros">{panelFiltros}</aside>

        <div className="vc-main">
          <div className="vc-bar">
            <p className="mb-0" aria-live="polite">
              {editando
                ? <><T k="barra.mostrando" /> <small className="ce-nota">(sin resultados: <T k="barra.sin" />)</small></>
                : visibles.length === 0 ? <T k="barra.sin" /> : <T k="barra.mostrando" vars={{ desde: desde + 1, hasta: desde + pagVisible.length, total: visibles.length }} />}
              {q && <button type="button" className="vc-chip" onClick={quitarBusqueda} aria-label="Quitar búsqueda">“{params.get('q')}” <Icon name="x" /></button>}
            </p>
            <div className="vc-bar__right">
              <Boton className="vc-filterbtn" onClick={() => setPanel(true)}><Icon name="menu" /> <T k="filtros.boton" /></Boton>
              {editando ? (
                <div className="vc-select vc-select--edit"><T k="orden.prefijo" /> {Object.values(ORDENES).map(([clave]) => <span key={clave} className="ce-opcion"><T k={clave} /></span>)}</div>
              ) : (
                <select className="vc-select" value={orden} onChange={(e) => { setOrden(e.target.value); setPagina(1); }} aria-label="Ordenar productos">
                  {Object.entries(ORDENES).map(([v, [clave]]) => <option key={v} value={v}>{t('orden.prefijo')} {t(clave)}</option>)}
                </select>
              )}
            </div>
          </div>

          <Async state={productos}>{() => (
            pagVisible.length === 0
              ? <div className="vc-empty"><h3><T k="vacio.titulo" /></h3><p><T k="vacio.texto" /></p><Boton className="vc-linkbtn" onClick={limpiar}><T k="vacio.limpiar" /></Boton></div>
              : <div className="vc-grid">{pagVisible.map((p) => <CatalogCard key={p.id} p={p} />)}</div>
          )}</Async>

          {editando && (
            <div className="ce-extra" aria-label="Mensaje cuando no hay resultados">
              <small>Así se ve cuando no hay resultados:</small>
              <div className="vc-empty"><h3><T k="vacio.titulo" /></h3><p><T k="vacio.texto" /></p><Boton className="vc-linkbtn"><T k="vacio.limpiar" /></Boton></div>
            </div>
          )}

          {paginas > 1 && (
            <nav className="vc-pager" aria-label="Páginas">
              {Array.from({ length: paginas }, (_, i) => (
                <button key={i} type="button" aria-current={i + 1 === actual ? 'page' : undefined} onClick={() => { setPagina(i + 1); document.getElementById('catalogo')?.scrollIntoView(); }}>{i + 1}</button>
              ))}
            </nav>
          )}
        </div>
      </section>
      <Benefits />

      <Offcanvas show={panel} onHide={() => setPanel(false)} className="vc-offcanvas">
        <Offcanvas.Header closeButton><Offcanvas.Title className="visually-hidden">Filtros</Offcanvas.Title></Offcanvas.Header>
        <Offcanvas.Body>{panelFiltros}</Offcanvas.Body>
      </Offcanvas>
    </>
  );
}
