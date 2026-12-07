-- Estados de pedido (los usa el panel de administración) y numeración con la marca Velora
alter table pedidos alter column estado set default 'En proceso';
alter table pedidos add constraint pedidos_estado_check check (estado in ('En proceso', 'Enviado', 'Completado', 'Cancelado'));

update pedidos set numero = 'VLR-' || substr(numero, 5) where numero like 'VEN-%';
update notificaciones set mensaje = replace(mensaje, 'VEN-', 'VLR-');
