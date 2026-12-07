-- =====================================================================
-- LIMPIEZA POSTERIOR A LA DEMOSTRACIÓN  ·  ejecutar SOLO cuando ya no necesites las consultas
-- de completitud C1/C2 de 01_… y 02_… (esas comparan contra las instantáneas).
-- La aplicación NO depende de estas tablas, por lo que borrarlas es seguro.
-- =====================================================================

-- En la base de RENDER: la instantánea contiene los hashes de contraseña de todos los usuarios
drop table if exists usuarios_pre_fragmentacion;

-- En la base de SUPABASE: instantánea del catálogo original
drop table if exists productos_pre_fragmentacion;
