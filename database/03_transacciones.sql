-- =====================================================================
-- TRANSACCIONES DEL SISTEMA (scripts SQL equivalentes a lo que ejecuta el backend)
-- T1 y T2 se ejecutan en la base de RENDER. T3 se ejecuta en la base de SUPABASE.
-- Cada bloque limpia sus datos de prueba al final.
-- =====================================================================

-- ---------------------------------------------------------------------
-- T1 · Alta de usuario  (RENDER · fragmentación vertical)
-- Debe escribir en los DOS fragmentos o en ninguno.
-- ---------------------------------------------------------------------
-- T1a. Caso exitoso: COMMIT
begin;
  with nuevo as (
    insert into usuarios_perfil (nombre, apellido, telefono, email, rol)
    values ('Demo', 'Transacción', '999999999', 'demo.tx@velora.com', 'user')
    returning id)
  insert into usuarios_seguridad (id, password_hash)
  select id, '$2a$10$hash-de-demostracion' from nuevo;
commit;
select * from usuarios where email = 'demo.tx@velora.com';          -- aparece completo (JOIN de los 2 fragmentos)

-- T1b. Caso fallido: ROLLBACK (el perfil insertado dentro de la transacción desaparece)
begin;
  insert into usuarios_perfil (nombre, apellido, telefono, email, rol)
  values ('Fantasma', 'Rollback', '000000000', 'fantasma.tx@velora.com', 'user');
  select count(*) as dentro_de_la_transaccion from usuarios_perfil where email = 'fantasma.tx@velora.com';  -- 1
rollback;
select count(*) as despues_del_rollback from usuarios_perfil where email = 'fantasma.tx@velora.com';       -- 0

-- ---------------------------------------------------------------------
-- T2 · Registro de un pedido  (RENDER)
-- Pedido + ítems + notificación: todo o nada.
-- ---------------------------------------------------------------------
begin;
  with p as (
    insert into pedidos (numero, usuario_id, cliente, metodo_pago, datos_pago, subtotal, envio, total)
    values ('VEN-' || nextval('pedido_numero_seq'), null,
            '{"nombre":"Cliente Demo","telefono":"999999999","direccion":"Av. Demo 123","departamento":"Ica"}',
            'Yape', '{"numeroYape":"999888777"}', 336.00, 15.00, 351.00)
    returning id, numero),
  i as (
    insert into pedido_items (pedido_id, producto_id, nombre, talla, cantidad, precio_unitario)
    select id, 2, 'Conjunto Dama Luxury', 'M', 1, 336.00 from p
    returning pedido_id)
  insert into notificaciones (tipo, mensaje)
  select 'venta', 'Nueva venta registrada: ' || numero from p;
commit;
select p.numero, p.total, i.nombre, i.cantidad
from pedidos p join pedido_items i on i.pedido_id = p.id
where p.cliente ->> 'nombre' = 'Cliente Demo';

-- ---------------------------------------------------------------------
-- Limpieza de T1 y T2 (RENDER)
-- ---------------------------------------------------------------------
delete from pedidos  where cliente ->> 'nombre' = 'Cliente Demo';    -- los ítems caen en cascada
delete from notificaciones where mensaje like 'Nueva venta registrada: VEN-%' and creado_en > now() - interval '1 hour';
delete from usuarios_perfil where email = 'demo.tx@velora.com';     -- la seguridad cae en cascada

-- =====================================================================
-- T3 · Reserva de stock  (SUPABASE · fragmentación horizontal)  → ejecutar en la base de Supabase
-- UPDATE condicional atómico: nunca deja el stock en negativo.
-- =====================================================================
-- begin;
--   update productos set stock = stock - 1 where id = 2 and activo and stock >= 1 returning id, nombre, stock;
-- commit;
-- -- Si devuelve 0 filas no había stock suficiente → el backend responde 409 y no crea el pedido.
-- -- Para dejar el stock como estaba:
-- update productos set stock = stock + 1 where id = 2;

-- NOTA: una compra completa toca las DOS bases (stock en Supabase, pedido en Render). No existe una
-- transacción única entre bases distintas, por eso el backend aplica el patrón "saga":
-- (1) reservar stock (T3)  →  (2) registrar el pedido (T2)  →  (3) si el paso 2 falla, devolver el stock.

-- =====================================================================
-- T4 · Cancelación de un pedido  (RENDER + SUPABASE)  → transacción COMPENSATORIA de la saga
-- Fase 1 (Render, atómica): cambia el estado SOLO si sigue en el estado esperado y escribe el historial.
-- Fase 2 (Supabase): devuelve el stock de cada ítem.  El backend lo hace en PedidoEstadoService.
-- =====================================================================
-- Fase 1 · base de RENDER (reemplaza 1 por el id del pedido a cancelar; debe estar "En proceso" o "Enviado")
-- begin;
--   update pedidos set estado = 'Cancelado' where id = 1 and estado in ('En proceso', 'Enviado') returning id, numero;
--   -- si devolvió 0 filas: otro usuario lo cambió antes o ya era final → no se hace nada más
--   insert into pedido_historial (pedido_id, estado, actor, nota) values (1, 'Cancelado', 'admin:demo', 'Stock devuelto al catálogo');
-- commit;
-- select estado, actor, nota, creado_en from pedido_historial where pedido_id = 1 order by creado_en, id;   -- línea de tiempo
--
-- Fase 2 · base de SUPABASE (por cada ítem del pedido)
-- update productos set stock = stock + 1 where id = 2;
