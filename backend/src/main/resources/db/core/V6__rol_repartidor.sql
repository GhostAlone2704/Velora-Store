-- Nuevo rol "repartidor": ve los pedidos en estado "Enviado" y los marca como "Completado" al entregarlos.
alter table usuarios_perfil drop constraint if exists usuarios_perfil_rol_check;
alter table usuarios_perfil add constraint usuarios_perfil_rol_check check (rol in ('user','admin','repartidor'));
