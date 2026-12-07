-- Historial de estados de cada pedido (auditoría + línea de tiempo con fechas reales).
-- Vive en la base de Render junto a "pedidos". Cada cambio de estado inserta una fila en la MISMA transacción.
create table pedido_historial (
  id        bigint generated always as identity primary key,
  pedido_id bigint      not null references pedidos(id) on delete cascade,
  estado    text        not null,
  actor     text        not null default 'sistema',   -- cliente | admin:<email> | repartidor:<email> | sistema
  nota      text,
  creado_en timestamptz not null default now()
);
create index idx_pedido_historial_pedido on pedido_historial (pedido_id, creado_en, id);

-- Los pedidos que ya existían reciben una fila inicial con su estado actual
insert into pedido_historial (pedido_id, estado, actor, nota, creado_en)
select id, estado, 'sistema', 'Registro inicial (pedido anterior al historial)', creado_en from pedidos;
