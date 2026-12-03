# Guía para ejecutar Velora en tu PC (Windows) y conseguir las credenciales

No necesitas Docker ni Maven. Necesitas: **Java 21** y **Node.js 18+**.

## Paso 0 · Verifica lo instalado (PowerShell)
```powershell
java -version     # debe decir 21.x   → si no: instala "Temurin 21 JDK" (adoptium.net)
node -v           # debe decir v18 o superior → si no: nodejs.org (LTS)
```
Si instalaste algo recién, **cierra y vuelve a abrir** PowerShell.

## Paso 1 · Crea tus dos bases en la nube (una sola vez)
### Supabase (base 1: catálogo)
1. supabase.com → *New project*. Elige región y **anota la contraseña de la base** (si la olvidas: *Project Settings → Database → Reset database password*).
2. Pulsa **Connect** (arriba) → pestaña **Session pooler** (puerto 5432). Ahí ves el host `aws-0-XXXX.pooler.supabase.com` y el usuario `postgres.<project-ref>`.
3. Llena en `.env`:
   - `SUPABASE_DB_URL=jdbc:postgresql://<ESE HOST>:5432/postgres?sslmode=require`
   - `SUPABASE_DB_USER=postgres.<project-ref>`
   - `SUPABASE_DB_PASSWORD=<tu contraseña>`

### Render (base 2: usuarios y pedidos)
1. render.com → *New → PostgreSQL*. Ponle nombre (p. ej. `diamond-core-db`) y crea.
2. Cuando esté *Available*, abre la base → sección **Connections** → copia los datos **External**: *Hostname* (termina en `.render.com`), *Database*, *Username*, *Password*.
3. Llena en `.env`:
   - `RENDER_DB_URL=jdbc:postgresql://<HOSTNAME>:5432/<DATABASE>?sslmode=require`
   - `RENDER_DB_USER=<Username>` · `RENDER_DB_PASSWORD=<Password>`

> Estos datos son secretos: `.env` ya está en `.gitignore`. No los subas a GitHub ni los pegues en chats; si los compartes por error, regenera la contraseña.

## Paso 2 · Backend (terminal 1)
```powershell
cd diamond-store\backend
copy .env.example .env
notepad .env                 # rellena los valores del Paso 1 y guarda
.\mvnw.cmd spring-boot:run
```
La primera vez descarga Maven y las librerías (varios minutos). Verás "Started DiamondApplication" y Flyway habrá creado las tablas en **ambas** bases. Prueba: http://localhost:8080/api/productos debe mostrar 6 productos.

## Paso 3 · Frontend (terminal 2)
```powershell
cd diamond-store\frontend
npm install
npm run dev
```
Abre http://localhost:5173 e ingresa con `ADMIN_EMAIL` / `ADMIN_PASSWORD` (el administrador se crea solo al primer arranque).

## Si algo falla
| Síntoma | Causa probable |
|---|---|
| `'java' no se reconoce` | Falta Java 21 o no reabriste PowerShell |
| `JWT_SECRET` / `Could not resolve placeholder` | No existe `backend\.env` o ejecutas fuera de la carpeta `backend` |
| `Connection ... timed out` o `UnknownHost` (Supabase) | Usaste la conexión directa; usa **Session pooler** |
| `password authentication failed` | Usuario sin el sufijo `.<project-ref>` (Supabase) o clave mal copiada |
| El frontend muestra "No se pudo cargar" | El backend no está corriendo en el puerto 8080 |
| Render tarda en responder | Plan gratis: la API/BD puede tardar ~1 min en despertar |
