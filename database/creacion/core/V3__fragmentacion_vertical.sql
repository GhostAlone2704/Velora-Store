-- =====================================================================
-- FRAGMENTACIÓN VERTICAL de "usuarios"  (base Render)
-- Criterio: datos de perfil (de uso frecuente) vs. datos sensibles de seguridad
--   · usuarios_perfil    → id, nombre, apellido, telefono, email, rol, creado_en
--   · usuarios_seguridad → id, password_hash, ultimo_acceso      (la contraseña cifrada queda aislada)
-- Ambos fragmentos conservan la clave primaria "id" (relación 1 a 1 con FK).
-- "usuarios" pasa a ser una VISTA que reconstruye la tabla original con un JOIN.
-- =====================================================================

-- 1) Fragmentos
create table usuarios_perfil (
  id        bigint generated always as identity primary key,
  nombre    text        not null default '',
  apellido  text        not null default '',
  telefono  text        not null default '',
  email     text        not null,
  rol       text        not null default 'user' check (rol in ('user','admin')),
  creado_en timestamptz not null default now()
);
create unique index uq_usuarios_perfil_email on usuarios_perfil (lower(email));

create table usuarios_seguridad (
  id            bigint primary key references usuarios_perfil(id) on delete cascade,
  password_hash text        not null,
  ultimo_acceso timestamptz
);

-- 2) Migrar datos existentes conservando los mismos id
insert into usuarios_perfil (id, nombre, apellido, telefono, email, rol, creado_en)
  overriding system value
  select id, nombre, apellido, telefono, email, rol, creado_en from usuarios;

insert into usuarios_seguridad (id, password_hash, ultimo_acceso)
  select id, password_hash, ultimo_acceso from usuarios;

select setval(pg_get_serial_sequence('usuarios_perfil', 'id'),
              coalesce((select max(id) from usuarios), 0) + 1, false);

-- 3) Las claves foráneas de otras tablas pasan a apuntar al fragmento de perfil
alter table favoritos drop constraint favoritos_usuario_id_fkey;
alter table favoritos add  constraint favoritos_usuario_id_fkey
  foreign key (usuario_id) references usuarios_perfil(id) on delete cascade;

alter table pedidos drop constraint pedidos_usuario_id_fkey;
alter table pedidos add  constraint pedidos_usuario_id_fkey
  foreign key (usuario_id) references usuarios_perfil(id) on delete set null;

-- 4) La tabla original se conserva como instantánea (para demostrar la reconstrucción)
alter table usuarios rename to usuarios_pre_fragmentacion;

-- 5) Tabla lógica: reconstruye "usuarios" con un JOIN de ambos fragmentos (la usa la aplicación para leer)
create view usuarios as
  select p.id, p.nombre, p.apellido, p.telefono, p.email, s.password_hash, p.rol, s.ultimo_acceso, p.creado_en
  from usuarios_perfil p
  join usuarios_seguridad s on s.id = p.id;
