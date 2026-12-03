-- =====================================================================
-- BASE 1 · SUPABASE  →  Catálogo y contenido público (lectura intensiva)
-- =====================================================================
create table productos (
  id              bigint generated always as identity primary key,
  nombre          text           not null,
  categoria       text           not null,
  precio          numeric(10,2)  not null check (precio >= 0),
  stock           int            not null default 0 check (stock >= 0),
  color_principal text,
  material        text,
  diseno          text,
  cuidados        text,
  descripcion     text,
  imagen          text,
  galeria         text[]         not null default '{}',
  tallas          text[]         not null default '{}',
  nuevo           boolean        not null default false,
  destacado       boolean        not null default false,
  descuento       int            not null default 0 check (descuento between 0 and 100),
  activo          boolean        not null default true,
  creado_en       timestamptz    not null default now()
);
create index idx_productos_categoria on productos (categoria) where activo;

-- Textos editables del landing / shop y selección de destacados (antes: "contenidoPaginas")
create table contenido_paginas (
  pagina text  not null,
  clave  text  not null,
  valor  jsonb not null,
  primary key (pagina, clave)
);

-- Datos de la tienda: nombre, whatsapp, instagram, facebook (antes: "configTienda")
create table config_tienda (
  clave text primary key,
  valor text not null default ''
);

-- Seguridad: Supabase expone el esquema public por su API REST.
-- RLS activado SIN políticas = la API anónima no puede leer ni escribir nada.
-- Solo el backend (rol postgres vía pooler) accede a estos datos.
alter table productos         enable row level security;
alter table contenido_paginas enable row level security;
alter table config_tienda     enable row level security;
