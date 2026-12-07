-- Cambio de marca: el nombre definitivo de la tienda es Velora (antes: "Diamond Store", nombre provisional)
update config_tienda set valor = 'Velora' where clave = 'nombreTienda' and valor = 'Diamond Store';
update contenido_paginas set valor = cast('"Velora"' as jsonb)
 where pagina = 'inicio' and clave = 'heroTitulo' and valor = cast('"Diamond Store"' as jsonb);
