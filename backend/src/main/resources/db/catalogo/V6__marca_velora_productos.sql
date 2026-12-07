-- Cambio de marca en los datos del catálogo: las descripciones sembradas mencionaban "Diamond Store".
-- Se hace en una migración nueva porque V2 ya fue aplicada y Flyway valida su checksum.
-- No toca la columna "categoria", así que ninguna fila cambia de fragmento.
update productos
   set descripcion = replace(descripcion, 'Diamond Store', 'Velora')
 where descripcion like '%Diamond Store%';
