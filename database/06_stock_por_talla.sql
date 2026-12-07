-- =====================================================================
-- STOCK POR TALLA · consultas de verificación (ejecutar en la base de SUPABASE)
-- Script de creación: backend/src/main/resources/db/catalogo/V7__stock_por_talla.sql (copia en database/creacion/catalogo/)
-- =====================================================================

-- A) Stock de cada talla por producto, y en qué fragmento está
select tableoid::regclass as fragmento, id, nombre, tallas, stock_tallas, stock from productos order by id;

-- B) CONSISTENCIA: "stock" = suma de las tallas en todo producto con tallas (debe devolver 0 filas)
select id, nombre, stock, (select coalesce(sum(value::int), 0) from jsonb_each_text(stock_tallas)) as suma_tallas
from productos
where cardinality(tallas) > 0
  and stock <> (select coalesce(sum(value::int), 0) from jsonb_each_text(stock_tallas));

-- C) Ninguna talla en negativo (debe devolver 0 filas)
select p.id, p.nombre, e.key as talla, e.value as stock
from productos p, jsonb_each_text(p.stock_tallas) e
where e.value::int < 0;

-- D) Reserva atómica de 1 unidad de la talla M del producto 2 (UPDATE condicional; 0 filas = sin stock de esa talla)
-- begin;
--   update productos set
--     stock_tallas = jsonb_set(stock_tallas, array['M'], to_jsonb(coalesce((stock_tallas ->> 'M')::int, 0) - 1)),
--     stock = stock - 1
--   where id = 2 and activo and coalesce((stock_tallas ->> 'M')::int, 0) >= 1
--   returning id, nombre, stock_tallas, stock;
-- rollback;   -- (o COMMIT y luego devolver con + 1)
