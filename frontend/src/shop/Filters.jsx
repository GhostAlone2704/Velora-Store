import { Boton, T } from '../content/ContentProvider.jsx';
import { colorHex } from './colors.js';

/** Casillas: cada una alterna un valor dentro del grupo `campo` del borrador. */
function Casillas({ campo, items, borrador, alternar }) {
  return items.map(({ valor, etiqueta, n }) => (
    <label className="vc-check" key={valor}>
      <input type="checkbox" checked={borrador[campo].includes(valor)} onChange={() => alternar(campo, valor)} />
      <span className="vc-check__box" aria-hidden="true" />
      <span>{etiqueta}{n != null && <em> ({n})</em>}</span>
    </label>
  ));
}

/** Panel "Filtrar por": se edita un borrador y solo se aplica al pulsar "Aplicar filtros". */
export default function Filters({ datos, borrador, setBorrador, aplicar, limpiar }) {
  const alternar = (campo, valor) => setBorrador((b) => ({
    ...b, [campo]: b[campo].includes(valor) ? b[campo].filter((x) => x !== valor) : [...b[campo], valor],
  }));
  const comunes = { borrador, alternar };

  return (
    <div className="vc-filters__body">
      <div className="vc-filters__head">
        <h2><T k="filtros.titulo" /></h2>
        <Boton className="vc-linkbtn" onClick={limpiar}><T k="filtros.limpiar" /></Boton>
      </div>

      {datos.tipos.length > 0 && (
        <fieldset className="vc-group"><legend><T k="filtros.tipo" /></legend><Casillas campo="tipos" items={datos.tipos} {...comunes} /></fieldset>
      )}
      {datos.categorias.length > 0 && (
        <fieldset className="vc-group"><legend><T k="filtros.categoria" /></legend><Casillas campo="categorias" items={datos.categorias} {...comunes} /></fieldset>
      )}
      {datos.tallas.length > 0 && (
        <fieldset className="vc-group"><legend><T k="filtros.talla" /></legend><Casillas campo="tallas" items={datos.tallas} {...comunes} /></fieldset>
      )}
      {datos.colores.length > 0 && (
        <fieldset className="vc-group"><legend><T k="filtros.color" /></legend>
          <div className="vc-swatches">
            {datos.colores.map(({ valor, etiqueta }) => (
              <button key={valor} type="button" role="checkbox" aria-checked={borrador.colores.includes(valor)} title={etiqueta} aria-label={etiqueta}
                      className="vc-swatch" style={{ background: colorHex(etiqueta) }} onClick={() => alternar('colores', valor)} />
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="vc-group"><legend><T k="filtros.precio" /></legend><Casillas campo="precios" items={datos.precios} {...comunes} /></fieldset>

      <Boton className="vc-apply" onClick={aplicar}><T k="filtros.aplicar" /></Boton>
    </div>
  );
}
