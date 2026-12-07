# Scripts de creación (copia de las migraciones Flyway)

Son los mismos archivos que ejecuta el backend al arrancar (`backend/src/main/resources/db/…`).
Se copian aquí para el informe (punto 6) y para ejecutarlos a mano si hiciera falta.
**Si cambias una migración, copia de nuevo el archivo aquí.**

| Base | Carpeta | Orden | Qué crea |
|---|---|---|---|
| Supabase | `catalogo/` | V1 → V6 | V1 tabla `productos` · V2 datos · **V3 fragmentación horizontal** · V4–V6 ajustes de marca/tipo |
| Render   | `core/`     | V1 → V10 | V1 usuarios, pedidos… · V2 envíos · **V3 fragmentación vertical** · V4–V8 estados, historial, boletas · **V9 pagos con confirmación** · **V10 devoluciones y notas de crédito** |

Los scripts clave para el informe son `catalogo/V3__fragmentacion_horizontal.sql` y `core/V3__fragmentacion_vertical.sql`.
Ejecutar siempre en orden. Las consultas de verificación están en `../01_…`, `../02_…` y `../03_…`.
