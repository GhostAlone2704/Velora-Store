-- STOCK POR TALLA. "stock_tallas" guarda el stock de cada talla, p. ej. {"S":3,"M":5,"L":0}.
-- "stock" pasa a ser la SUMA de las tallas (lo mantiene la aplicación) para no romper tarjetas, filtros ni reportes.
-- Productos sin tallas (accesorios, joyas) siguen usando solo "stock" y tienen stock_tallas = {}.
-- Al ser columna de la tabla particionada, se agrega automáticamente a los 3 fragmentos.
alter table productos add column stock_tallas jsonb not null default '{}';

-- Reparto inicial: el stock actual se divide en partes iguales entre las tallas (el resto va a las primeras),
-- de modo que la suma por tallas coincide EXACTAMENTE con el stock que ya había.
update productos p
set stock_tallas = (
  select jsonb_object_agg(t.talla, p.stock / t.n + case when t.ord <= p.stock % t.n then 1 else 0 end)
  from (select u.talla, u.ord, count(*) over () as n
        from unnest(p.tallas) with ordinality as u(talla, ord)) t
)
where cardinality(p.tallas) > 0;
