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

**Render** — con `render.yaml` (New → Blueprint) se crean la base `diamond-core-db`, la API y el sitio. Completa las variables marcadas `sync: false`.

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
