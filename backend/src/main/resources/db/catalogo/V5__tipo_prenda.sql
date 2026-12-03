-- =====================================================================
-- Segunda clasificación de productos: "tipo" de prenda (lista fija).
-- La fragmentación horizontal NO cambia: sigue siendo por "categoria" (género).
-- Al agregar la columna a la tabla particionada, los 3 fragmentos la heredan.
-- =====================================================================
alter table productos add column tipo text not null default 'accesorio';
alter table productos add constraint productos_tipo_check check (tipo in ('camisa','camiseta','vestido','pantalon','chaqueta','conjunto','anillo','joya','accesorio'));

update productos set tipo = case nombre
  when 'Conjunto Varón Elegance' then 'conjunto'
  when 'Conjunto Dama Luxury'    then 'conjunto'
  when 'Royal Navy Suit'         then 'conjunto'
  when 'Urban Prestige'          then 'chaqueta'
  when 'White Pearl'             then 'vestido'
  when 'Golden Queen'            then 'camiseta'
  else tipo end;

create index idx_productos_tipo on productos (tipo) where activo;
