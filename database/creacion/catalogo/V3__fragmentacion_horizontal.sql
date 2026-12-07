-- =====================================================================
-- FRAGMENTACIÓN HORIZONTAL de "productos"  (base Supabase)
-- Criterio: columna "categoria" (lista de valores)
--   · productos_hombre → categoria = 'hombre'
--   · productos_mujer  → categoria = 'mujer'
--   · productos_otros  → cualquier otra categoría (fragmento por defecto: garantiza completitud)
-- Cada fragmento es una tabla física independiente; "productos" es la tabla lógica que
-- los une, por lo que la aplicación no cambia (INSERT/UPDATE/DELETE se enrutan solos).
-- =====================================================================

-- 1) La tabla original se conserva como instantánea para demostrar la completitud.
alter table productos rename to productos_pre_fragmentacion;
alter index idx_productos_categoria rename to idx_prefrag_categoria;

-- 2) Tabla lógica particionada (la clave primaria debe incluir el criterio de fragmentación)
create sequence productos_frag_id_seq;

create table productos (
  id              bigint         not null default nextval('productos_frag_id_seq'),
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
  creado_en       timestamptz    not null default now(),
  constraint productos_frag_pkey primary key (id, categoria)
) partition by list (categoria);

alter sequence productos_frag_id_seq owned by productos.id;

-- 3) Fragmentos
create table productos_hombre partition of productos for values in ('hombre');
create table productos_mujer  partition of productos for values in ('mujer');
create table productos_otros  partition of productos default;

-- 4) Migrar los datos existentes (PostgreSQL los reparte en el fragmento que corresponde)
insert into productos (id, nombre, categoria, precio, stock, color_principal, material, diseno, cuidados,
                       descripcion, imagen, galeria, tallas, nuevo, destacado, descuento, activo, creado_en)
select id, nombre, categoria, precio, stock, color_principal, material, diseno, cuidados,
       descripcion, imagen, galeria, tallas, nuevo, destacado, descuento, activo, creado_en
from productos_pre_fragmentacion;

select setval('productos_frag_id_seq', coalesce((select max(id) from productos_pre_fragmentacion), 0) + 1, false);

create index idx_productos_categoria on productos (categoria) where activo;

-- 5) Seguridad: RLS sin políticas en tabla lógica, fragmentos e instantánea (la API pública de Supabase no los ve)
alter table productos                  enable row level security;
alter table productos_hombre           enable row level security;
alter table productos_mujer            enable row level security;
alter table productos_otros            enable row level security;
alter table productos_pre_fragmentacion enable row level security;
