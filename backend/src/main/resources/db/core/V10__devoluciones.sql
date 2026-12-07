-- =====================================================================
-- DEVOLUCIONES (base de Render). Solo sobre pedidos "Completado" y dentro del plazo (app.devolucion.dias).
--   Solicitada → Aprobada → Completada (mercadería recibida: stock repuesto + reembolso + nota de crédito)
--                ↘ Rechazada (admin, antes o después de revisar la mercadería)
-- =====================================================================
create sequence devolucion_numero_seq start 1001;

create table devoluciones (
  id            bigint generated always as identity primary key,
  numero        text          not null unique,                                   -- DEV-1001
  pedido_id     bigint        not null references pedidos(id) on delete cascade,
  usuario_id    bigint        references usuarios_perfil(id) on delete set null,   -- "usuarios" es una vista (V3): la FK apunta al fragmento de perfil
  estado        text          not null default 'Solicitada' check (estado in ('Solicitada', 'Aprobada', 'Rechazada', 'Completada')),
  motivo        text          not null,
  comentario    text,
  reembolso     numeric(10,2) not null check (reembolso > 0),                    -- productos devueltos (el envío no se reembolsa)
  nota_admin    text,
  creado_en     timestamptz   not null default now(),
  resuelto_en   timestamptz,                                                     -- cuando se aprobó o rechazó
  completado_en timestamptz
);
create index idx_devoluciones_pedido  on devoluciones (pedido_id);
create index idx_devoluciones_usuario on devoluciones (usuario_id);
create index idx_devoluciones_estado  on devoluciones (estado);

-- Snapshot de lo que se devuelve (igual que pedido_items: el catálogo puede cambiar después)
create table devolucion_items (
  id              bigint generated always as identity primary key,
  devolucion_id   bigint        not null references devoluciones(id) on delete cascade,
  producto_id     bigint        not null,
  nombre          text          not null,
  talla           text,
  cantidad        int           not null check (cantidad > 0),
  precio_unitario numeric(10,2) not null,
  imagen          text
);
create index idx_devolucion_items on devolucion_items (devolucion_id);

-- Nota de crédito (SIMULADA): documento que respalda el reembolso. Correlativo sin saltos, igual que la boleta.
insert into series_comprobante (serie, ultimo) values ('BC01', 0);

create table notas_credito (
  id            bigint generated always as identity primary key,
  devolucion_id bigint        not null unique references devoluciones(id) on delete cascade,
  serie         text          not null references series_comprobante(serie),
  correlativo   int           not null,
  total         numeric(10,2) not null,
  emitido_en    timestamptz   not null default now(),
  unique (serie, correlativo)
);
