-- =====================================================================
-- FLUJO DE PAGO CON CONFIRMACIÓN (base de Render, junto a "pedidos")
--   El pedido nace en "Pendiente de pago" con el stock YA reservado. Solo cuando el cliente confirma el pago
--   (código de verificación) pasa a "En proceso" y recién ahí se emite la boleta.
--   Si el pago se rechaza, se cancela o vence, el pedido se cancela y el stock se devuelve (compensación de la saga).
-- =====================================================================
alter table pedidos drop constraint pedidos_estado_check;
alter table pedidos add constraint pedidos_estado_check
  check (estado in ('Pendiente de pago', 'En proceso', 'Enviado', 'Completado', 'Cancelado'));

create sequence pago_referencia_seq start 700001;

create table pagos (
  id            bigint generated always as identity primary key,
  pedido_id     bigint        not null unique references pedidos(id) on delete cascade,   -- un pago por pedido
  metodo        text          not null,
  monto         numeric(10,2) not null,
  estado        text          not null default 'Pendiente' check (estado in ('Pendiente', 'Aprobado', 'Rechazado', 'Expirado')),
  semilla       text          not null,                    -- de aquí se deriva el código de verificación (nunca sale por la API)
  referencia    text,                                      -- nº de operación, solo cuando el pago es aprobado
  motivo        text,                                      -- por qué fue rechazado / expiró
  intentos      int           not null default 0,          -- códigos incorrectos (máx. 3)
  creado_en     timestamptz   not null default now(),
  expira_en     timestamptz   not null,
  confirmado_en timestamptz
);
-- índice parcial: el barrido de pagos vencidos solo mira los pendientes
create index idx_pagos_pendientes on pagos (expira_en) where estado = 'Pendiente';

-- Pedidos anteriores a este cambio: ya estaban pagados
insert into pagos (pedido_id, metodo, monto, estado, semilla, referencia, creado_en, expira_en, confirmado_en)
select id, metodo_pago, total, 'Aprobado', md5(random()::text || id::text), 'OP-' || nextval('pago_referencia_seq'),
       creado_en, creado_en, creado_en
from pedidos order by creado_en, id;
