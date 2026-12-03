-- =====================================================================
-- FRAGMENTACIÓN HORIZONTAL · consultas de verificación (ejecutar en Supabase → SQL Editor)
-- Tabla fragmentada : productos            Base: Supabase (catálogo)
-- Criterio          : categoria (hombre | mujer | otros por defecto)
-- Justificación     : el catálogo se consulta casi siempre filtrado por categoría (menú "Shop"),
--                     por lo que cada consulta toca un solo fragmento; los fragmentos son disjuntos
--                     por definición y podrían alojarse en servidores distintos si el catálogo crece.
-- (El script de creación de los fragmentos está en
--  backend/src/main/resources/db/catalogo/V3__fragmentacion_horizontal.sql)
-- =====================================================================

-- A) ¿Qué fragmentos existen y cuántas filas tiene cada uno?
select 'productos_hombre' as fragmento, count(*) as filas from productos_hombre
union all select 'productos_mujer',  count(*) from productos_mujer
union all select 'productos_otros',  count(*) from productos_otros;

-- B) Cada fila, con el fragmento físico donde está almacenada
select tableoid::regclass as fragmento, id, nombre, categoria from productos order by id;

-- C) COMPLETITUD: la unión de los fragmentos recupera la tabla original
--    C1. Misma cantidad de filas que la instantánea tomada antes de fragmentar
select
  (select count(*) from productos_pre_fragmentacion) as filas_tabla_original,
  (select count(*) from (select * from productos_hombre
                         union all select * from productos_mujer
                         union all select * from productos_otros) u) as filas_union_fragmentos;

--    C2. Diferencia en ambos sentidos: deben devolver 0 filas
--        (válido justo después de migrar; luego el catálogo cambia legítimamente)
select count(*) as faltan_en_union from (
  select * from productos_pre_fragmentacion
  except
  (select * from productos_hombre union all select * from productos_mujer union all select * from productos_otros)
) x;
select count(*) as sobran_en_union from (
  (select * from productos_hombre union all select * from productos_mujer union all select * from productos_otros)
  except
  select * from productos_pre_fragmentacion
) x;

-- D) DISJUNCIÓN: ningún id aparece en dos fragmentos (debe devolver 0 filas)
select id from (select id from productos_hombre union all select id from productos_mujer union all select id from productos_otros) u
group by id having count(*) > 1;

-- E) La tabla lógica no guarda filas propias: todo vive en los fragmentos (debe dar 0)
select count(*) as filas_en_tabla_padre from only productos;

-- F) Enrutamiento automático: la consulta filtrada solo lee un fragmento (ver "Scans" en el plan)
explain select * from productos where categoria = 'mujer';
