# Velora — migración a React + Spring Boot + 2 bases de datos en la nube

```
 Navegador ──► React + Bootstrap (Render Static Site)
                   │  HTTPS /api (JWT)
                   ▼
             Spring Boot API (Render Web Service)
              ├── JdbcClient "catalogo" ──► SUPABASE (Postgres)  productos · contenido · config tienda
              └── JdbcClient "core"     ──► RENDER   (Postgres)  usuarios · pedidos · favoritos · notificaciones · envíos
```
> Asumí que la segunda plataforma es **Render** (render.com), que ofrece PostgreSQL administrado.

## 1. Por qué esta división de datos
| Base | Contenido | Motivo |
|---|---|---|
| **Supabase** | `productos`, `contenido_paginas`, `config_tienda` | Datos públicos, mucha lectura, cacheables (la API envía `Cache-Control: 60 s`). |
| **Render** | `usuarios`, `pedidos`, `pedido_items`, `favoritos`, `notificaciones`, `costos_envio` | Datos privados y transaccionales (contraseñas cifradas, direcciones, pagos). |

**Consecuencias que debes conocer**
- No hay claves foráneas entre bases (`favoritos.producto_id` y `pedido_items.producto_id` apuntan al catálogo "por convención"). Los ítems guardan *snapshot* de nombre/precio, así que editar o borrar un producto no altera pedidos antiguos.
- No existe una transacción que abarque ambas bases. El checkout (`PedidoService`) usa el patrón **saga**: descuenta stock en Supabase con un `UPDATE … WHERE stock >= n` atómico → registra el pedido en Render → si esto falla, devuelve el stock. Si Supabase cayera justo durante la compensación, el stock podría quedar descontado de más; en ese caso se corrige desde el panel (o con un job de reconciliación, ver §7).

## 2. Ejecutar en local
Guía paso a paso para Windows (sin Docker ni Maven, con el paso a paso para obtener las credenciales de Supabase y Render): **[GUIA-LOCAL.md](GUIA-LOCAL.md)**.
Resumen: `backend/.env` (copia de `.env.example`) → `.\mvnw.cmd spring-boot:run` en `backend` → `npm install && npm run dev` en `frontend`. En Linux/macOS usa `./mvnw`. `docker-compose.yml` es opcional (dos Postgres locales).

## 3. Crear las bases en la nube
**Supabase** — crea el proyecto → *Connect* → **Session pooler** (puerto 5432). Úsalo en lugar de la conexión directa, porque esta última es IPv6 y Render conecta por IPv4. Usuario: `postgres.<project-ref>`.
`SUPABASE_DB_URL=jdbc:postgresql://aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require`
Las migraciones activan **RLS sin políticas**: la API REST pública de Supabase no puede tocar tus tablas; solo tu backend.

**Render** — con `render.yaml` (New → Blueprint) se crean la base `velora-core-db`, la API y el sitio. Completa las variables marcadas `sync: false`.

Las migraciones están en `backend/src/main/resources/db/{catalogo,core}` y Flyway las aplica solo al arrancar (también puedes pegarlas a mano en el SQL Editor de Supabase / `psql`).

## 4. Qué cambió respecto al proyecto original
| Antes | Ahora |
|---|---|
| 14 HTML (+7 de admin) | **1** `index.html` + rutas de React |
| 17 CSS | **1** `theme.css` (~100 líneas) sobre Bootstrap 5 |
| ~25 JS con datos en `localStorage` | 20 componentes React + API REST; datos en PostgreSQL |
| Contraseñas en texto plano (`"1234"`) | BCrypt + JWT; el rol se valida **en el servidor** |
| Precios calculados en el navegador | Recalculados en el servidor al comprar |
| Pedidos y stock sin control | Stock descontado atómicamente; envío tomado de la base |
| Respaldo = exportar `localStorage` | Respaldo = `pg_dump` / backups de Supabase y Render |

Errores del original corregidos en el camino: el filtro de **color** nunca coincidía (comparaba `producto.color` y el campo es `colorPrincipal`); el orden **precio mayor→menor** caía en el de nombre (faltaba un `break`); `logo.png` y `login-bg.webp` no existían con esa mayúscula/extensión (funciona en Windows, falla en Linux/Render); `hero.png` pesaba 6,3 MB → `hero.webp` 51 KB; `ofertashero.png` (3,8 MB) no se usaba.

Comportamientos que cambian a propósito: los **favoritos** ahora requieren iniciar sesión (así viajan entre dispositivos); en las tarjetas, "Añadir" lleva al detalle si el producto tiene tallas; se eliminó el avatar/preferencias de interfaz del admin y el respaldo por archivo (ya no tienen sentido con base de datos).

## 5. API (resumen)
Público: `GET /api/productos[/{id}] · /contenido · /config-tienda · /envios`, `POST /api/auth/{register,login}`, `POST /api/pedidos` (invitado o con sesión).
Cliente: `GET|PUT /api/me · GET /api/favoritos · POST /api/favoritos/{id} · GET /api/pedidos/mios`.
Admin (`ROLE_ADMIN`): `/api/admin/{dashboard, productos, usuarios, pedidos, notificaciones, contenido, config-tienda}`.

## 6. Límites de los planes gratuitos (verificados en 2026)
- **Render Postgres gratis: se elimina a los 30 días** (+14 de gracia, sin backups). Para una tienda real usa un plan de pago o exporta con `pg_dump`.
- **Supabase gratis: se pausa tras ~1 semana sin actividad**; hay que reactivarlo manualmente.
- **Render Web Service gratis: se duerme a los 15 min** (el primer request tarda ~1 min).

## 7. Pendiente / siguientes pasos
- El **pago sigue simulado** (solo guarda los últimos 4 dígitos). Para cobrar de verdad integra una pasarela (Culqi, Niubiz, Mercado Pago…).
- El formulario de **contacto** del inicio no envía nada (igual que el original); conéctalo a un correo o a una tabla.
- Las **imágenes** siguen en `frontend/public/Imagenes`. Puedes moverlas a un bucket de **Supabase Storage** y pegar su URL pública en el admin (`img()` ya acepta URLs).
- Job de reconciliación de stock y límite de intentos de login (rate-limiting) si el tráfico crece.

## 8. Estado de verificación
Probado: las 4 migraciones SQL en PostgreSQL 16 real, las consultas más delicadas (arrays, `RETURNING`, agregados) y `vite build` del frontend. **No probado**: la compilación y arranque de Spring Boot (el entorno donde lo preparé no alcanza Maven Central; solo verifiqué sintaxis Java) ni el flujo completo contra la API en vivo. Haz `mvn -q verify` y un recorrido manual (registro → compra → panel admin) antes de publicar.
"# Velora-Store" 

## 8. Cumplimiento del enunciado (Base de Datos II)
| Requisito | Dónde está |
|---|---|
| BD en la nube + cadena remota | Supabase y Render; `SUPABASE_DB_URL` / `RENDER_DB_URL` (con `sslmode=require`) |
| Credenciales por variables de entorno | `backend/.env` (no se sube a git) → `application.yml` las lee con `${…}` y **sin valores por defecto**: si falta una variable la app no arranca, en lugar de conectarse a `localhost` en silencio. `JWT_SECRET`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` también salen del entorno |
| Fragmentación horizontal | `productos` → `productos_hombre`, `productos_mujer`, `productos_otros` · `database/01_…` |
| Fragmentación vertical | `usuarios` → `usuarios_perfil`, `usuarios_seguridad` (+ vista `usuarios`) · `database/02_…` |
| Transacciones | `database/03_…` (T1, T2, T3 y saga entre bases) |
| Scripts de creación | `database/creacion/` (copia de las migraciones Flyway) |
| App con CRUD | Panel admin: productos, usuarios, pedidos · pestaña **Base de datos** (estado + verificación en vivo) |

## 9. Checklist antes de la demostración en vivo
- [ ] Abrir la URL de la API ~5 min antes (el plan gratuito de Render duerme el servicio y el primer arranque tarda).
- [ ] Verificar en el dashboard de Render que la base siga *Available* (las gratuitas expiran a los 30 días).
- [ ] Entrar al panel admin → **Base de datos** → "Verificar fragmentación": los 5 chequeos deben salir en verde.
- [ ] Tener abiertos el SQL Editor de Supabase y una consola `psql`/DBeaver a Render con `01_`, `02_` y `03_` listos.
- [ ] Después de la demo: ejecutar `database/04_limpieza_post_demo.sql` (borra las instantáneas con hashes de contraseña).

## 10. Lógica de negocio: ciclo de vida del pedido
```
 En proceso ──► Enviado ──► Completado   (final)
     │            │
     └────────────┴──► Cancelado         (final · devuelve el stock al catálogo)
```
| Regla | Dónde |
|---|---|
| Solo existen las transiciones del diagrama; cualquier otra devuelve 409 | `PedidoEstadoService.TRANSICIONES` (el panel solo ofrece las válidas) |
| Cancelar devuelve el stock (Supabase) → transacción compensatoria de la saga | `PedidoEstadoService.cambiar` |
| Dos cambios simultáneos no se pisan: `UPDATE … WHERE estado = <esperado>` | `CoreRepo.cambiarEstado` |
| No se puede eliminar un pedido activo (perdería el stock reservado) | `PedidoEstadoService.eliminar` |
| Cada cambio queda en `pedido_historial` (estado, fecha, actor, nota) en la misma transacción | migración `core/V7` |
| El cliente ve su línea de tiempo; el admin ve además quién hizo cada cambio | `GET /api/pedidos/{id}/historial` (dueño o admin) |
| Admin y repartidor cambian estados por el mismo servicio | `AdminController`, `RepartidorController` |

Límite conocido: si la devolución de stock fallara justo después de cancelar, el estado queda correcto y el error se
registra en el log con la palabra `RECONCILIAR` (no existe una transacción única entre dos bases).

## 11. Boleta de venta (simulada)
Cada compra genera su boleta **en la misma transacción** que el pedido (base Render): si el pedido falla, la boleta no existe y su número se revierte.
| Regla | Dónde |
|---|---|
| Serie `B001` + correlativo de 8 dígitos **sin saltos** (contador en `series_comprobante`, no una SEQUENCE) | `CoreRepo.emitirComprobante`, migración `core/V8` |
| Los precios incluyen IGV: `base = total / 1.18`, `IGV = total − base` | `CoreRepo.emitirComprobante` |
| DNI de 8 dígitos opcional; **obligatorio desde S/ 700** (regla que recordamos de SUNAT: verifícala antes de citarla en el informe) | `PedidoService.crear` |
| Cancelar el pedido **anula** la boleta (no se borra) | `CoreRepo.cambiarEstado` |
| Solo el dueño o un admin pueden verla (`GET /api/pedidos/{id}/comprobante`) | `MeController` |
| Se imprime o guarda como PDF desde el navegador (botón *Descargar PDF / Imprimir*) | `frontend/src/pages/Boleta.jsx` |

Es un **comprobante simulado**: una boleta electrónica real requiere un emisor autorizado por SUNAT (OSE/PSE) y un RUC real. Verificaciones SQL: `database/05_comprobantes.sql`.
