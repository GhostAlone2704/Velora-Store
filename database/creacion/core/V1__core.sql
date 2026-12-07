-- =====================================================================
-- BASE 2 · RENDER  →  Clientes y transacciones (datos privados / escritura)
-- =====================================================================
create table usuarios (
  id            bigint generated always as identity primary key,
  nombre        text not null default '',
  apellido      text not null default '',
  telefono      text not null default '',
  email         text not null,
  password_hash text not null,                       -- BCrypt, nunca texto plano
  rol           text not null default 'user' check (rol in ('user','admin')),
  ultimo_acceso timestamptz,
  creado_en     timestamptz not null default now()
);
create unique index uq_usuarios_email on usuarios (lower(email));

-- producto_id apunta al catálogo (otra base): NO hay FK entre bases distintas.
create table favoritos (
  usuario_id  bigint not null references usuarios(id) on delete cascade,
  producto_id bigint not null,
  primary key (usuario_id, producto_id)
);

create sequence pedido_numero_seq start 100001;

create table pedidos (
  id          bigint generated always as identity primary key,
  numero      text          not null unique,
  usuario_id  bigint        references usuarios(id) on delete set null,   -- null = invitado
  cliente     jsonb         not null,                                     -- nombre, teléfono, dirección, referencia, departamento
  metodo_pago text          not null,
  datos_pago  jsonb         not null default '{}',                        -- solo últimos 4 dígitos / nº Yape
  subtotal    numeric(10,2) not null,
  envio       numeric(10,2) not null,
  total       numeric(10,2) not null,
  estado      text          not null default 'Completado',
  creado_en   timestamptz   not null default now()
);
create index idx_pedidos_usuario on pedidos (usuario_id);
create index idx_pedidos_fecha   on pedidos (creado_en desc);

-- Snapshot del producto al momento de la compra (nombre/precio no cambian si luego editas el catálogo)
create table pedido_items (
  id              bigint generated always as identity primary key,
  pedido_id       bigint        not null references pedidos(id) on delete cascade,
  producto_id     bigint        not null,
  nombre          text          not null,
  talla           text,
  cantidad        int           not null check (cantidad > 0),
  precio_unitario numeric(10,2) not null,
  imagen          text
);
create index idx_items_pedido on pedido_items (pedido_id);

create table notificaciones (
  id        bigint generated always as identity primary key,
  tipo      text        not null,
  mensaje   text        not null,
  leida     boolean     not null default false,
  creado_en timestamptz not null default now()
);

create table costos_envio (
  departamento text primary key,
  costo        numeric(10,2) not null check (costo >= 0)
);
