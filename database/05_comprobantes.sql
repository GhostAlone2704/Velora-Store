-- =====================================================================
-- COMPROBANTES (boleta simulada) · consultas de verificación (ejecutar en la base de RENDER)
-- Script de creación: backend/src/main/resources/db/core/V8__comprobantes.sql (copia en database/creacion/core/)
-- =====================================================================

-- A) Cada pedido tiene exactamente UNA boleta (ambas deben devolver 0)
select count(*) as pedidos_sin_boleta from pedidos p left join comprobantes c on c.pedido_id = p.id where c.id is null;
select count(*) as boletas_sin_pedido from comprobantes c left join pedidos p on p.id = c.pedido_id where p.id is null;

-- B) Numeración SIN SALTOS: correlativo máximo = cantidad de boletas = último número de la serie
select (select max(correlativo) from comprobantes where serie = 'B001') as maximo,
       (select count(*)         from comprobantes where serie = 'B001') as cantidad,
       (select ultimo from series_comprobante    where serie = 'B001') as contador_serie;

-- C) Desglose tributario consistente: base + IGV = total, y total = total del pedido (debe devolver 0 filas)
select c.serie || '-' || lpad(c.correlativo::text, 8, '0') as boleta, c.total, p.total as total_pedido
from comprobantes c join pedidos p on p.id = c.pedido_id
where c.base_imponible + c.igv <> c.total or c.total <> p.total;

-- D) Pedido cancelado ⇔ boleta anulada (debe devolver 0 filas)
select p.numero, p.estado, c.anulado from pedidos p join comprobantes c on c.pedido_id = p.id
where (p.estado = 'Cancelado') <> c.anulado;

-- E) Vista de las boletas con su pedido
select c.serie || '-' || lpad(c.correlativo::text, 8, '0') as boleta, p.numero as pedido, c.cliente_nombre,
       c.cliente_documento as dni, c.base_imponible, c.igv, c.total, c.anulado
from comprobantes c join pedidos p on p.id = c.pedido_id
order by c.correlativo;
