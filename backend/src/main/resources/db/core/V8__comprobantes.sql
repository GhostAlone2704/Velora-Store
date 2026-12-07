-- Comprobantes de pago (boleta de venta SIMULADA, sin validez tributaria). Base de Render, junto a "pedidos".
-- Correlativo SIN SALTOS: se toma de series_comprobante con un UPDATE (bloquea la fila) dentro de la misma
-- transacción que crea el pedido; si el pedido falla y se revierte, el número también se revierte.
-- (una SEQUENCE no sirve: no se revierte y dejaría huecos en la numeración)
create table series_comprobante (
  serie  text primary key,
  ultimo int  not null default 0
);
insert into series_comprobante (serie, ultimo) values ('B001', 0);

create table comprobantes (
  id                bigint generated always as identity primary key,
  pedido_id         bigint        not null unique references pedidos(id) on delete cascade,
  serie             text          not null references series_comprobante(serie),
  correlativo       int           not null,
  tipo              text          not null default 'Boleta de venta electrónica (simulada)',
  cliente_nombre    text          not null,
  cliente_documento text,                                   -- DNI (8 dígitos); opcional bajo S/ 700
  base_imponible    numeric(10,2) not null,                 -- total / 1.18  (los precios incluyen IGV)
  igv               numeric(10,2) not null,                 -- total - base_imponible
  total             numeric(10,2) not null,
  anulado           boolean       not null default false,   -- cancelar el pedido ANULA la boleta (no se borra)
  emitido_en        timestamptz   not null default now(),
  anulado_en        timestamptz,
  unique (serie, correlativo),
  check (base_imponible + igv = total)
);

-- Pedidos anteriores: se les emite su boleta en orden cronológico
insert into comprobantes (pedido_id, serie, correlativo, cliente_nombre, base_imponible, igv, total, anulado, emitido_en, anulado_en)
select p.id, 'B001', (row_number() over (order by p.creado_en, p.id))::int, coalesce(p.cliente ->> 'nombre', ''),
       round(p.total / 1.18, 2), p.total - round(p.total / 1.18, 2), p.total,
       p.estado = 'Cancelado', p.creado_en, case when p.estado = 'Cancelado' then p.creado_en end
from pedidos p;
update series_comprobante set ultimo = (select count(*) from comprobantes) where serie = 'B001';
