-- =====================================================================
-- FRAGMENTACIÓN VERTICAL · consultas de verificación (ejecutar en la base de RENDER)
-- Tabla fragmentada : usuarios             Base: Render (usuarios y pedidos)
-- Fragmentos        : usuarios_perfil (id + datos de perfil)
--                     usuarios_seguridad (id + contraseña cifrada y último acceso)
-- Criterio          : separar datos de perfil (se leen a menudo, se muestran en pantalla) de datos
--                     sensibles (credenciales), que quedan aislados y con menos accesos.
-- (Script de creación: backend/src/main/resources/db/core/V3__fragmentacion_vertical.sql)
-- =====================================================================

-- A) Columnas de cada fragmento (ambos conservan la clave primaria "id")
select table_name as fragmento, column_name as columna
from information_schema.columns
where table_schema = 'public' and table_name in ('usuarios_perfil', 'usuarios_seguridad')
order by table_name, ordinal_position;

-- B) Contenido de cada fragmento (sin mostrar la contraseña cifrada completa)
select * from usuarios_perfil order by id;
select id, left(password_hash, 7) || '…' as password_hash, ultimo_acceso from usuarios_seguridad order by id;

-- C) RECONSTRUCCIÓN: JOIN de los fragmentos = tabla original
select p.id, p.nombre, p.apellido, p.telefono, p.email, s.password_hash, p.rol, s.ultimo_acceso, p.creado_en
from usuarios_perfil p
join usuarios_seguridad s on s.id = p.id
order by p.id;

--    C1. Misma cantidad de filas que la instantánea tomada antes de fragmentar
select
  (select count(*) from usuarios_pre_fragmentacion) as filas_tabla_original,
  (select count(*) from usuarios_perfil p join usuarios_seguridad s on s.id = p.id) as filas_join_fragmentos;

--    C2. Diferencia en ambos sentidos: deben devolver 0
--        (válido justo después de migrar: cada inicio de sesión actualiza "ultimo_acceso")
select count(*) as faltan_en_join from (
  select id, nombre, apellido, telefono, email, password_hash, rol, ultimo_acceso, creado_en from usuarios_pre_fragmentacion
  except
  select p.id, p.nombre, p.apellido, p.telefono, p.email, s.password_hash, p.rol, s.ultimo_acceso, p.creado_en
  from usuarios_perfil p join usuarios_seguridad s on s.id = p.id
) x;
select count(*) as sobran_en_join from (
  select p.id, p.nombre, p.apellido, p.telefono, p.email, s.password_hash, p.rol, s.ultimo_acceso, p.creado_en
  from usuarios_perfil p join usuarios_seguridad s on s.id = p.id
  except
  select id, nombre, apellido, telefono, email, password_hash, rol, ultimo_acceso, creado_en from usuarios_pre_fragmentacion
) x;

-- D) Integridad 1 a 1: ningún usuario sin su par (ambas deben devolver 0)
select count(*) as perfiles_sin_seguridad from usuarios_perfil p left join usuarios_seguridad s on s.id = p.id where s.id is null;
select count(*) as seguridad_sin_perfil   from usuarios_seguridad s left join usuarios_perfil p on p.id = s.id where p.id is null;

-- E) La vista "usuarios" (la que lee la aplicación) devuelve lo mismo que el JOIN
select count(*) as filas_vista_usuarios from usuarios;

-- Nota de seguridad: usuarios_pre_fragmentacion es una copia con contraseñas cifradas.
-- Tras la demostración puedes eliminarla:  drop table usuarios_pre_fragmentacion;
