package com.diamond.web;

import com.zaxxer.hikari.HikariDataSource;
import com.zaxxer.hikari.HikariPoolMXBean;
import java.net.URI;
import java.time.Instant;
import java.util.*;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

/** Estado de las dos bases en la nube y verificación de la fragmentación (rol ADMIN exigido en Security.java). */
@RestController
@RequestMapping("/api/admin/db")
public class DbEstadoController {

    private static final String UNION_IDS =
        "select id from productos_hombre union all select id from productos_mujer union all select id from productos_otros";

    private final JdbcClient cat, core;
    private final DataSource catDs, coreDs;

    public DbEstadoController(@Qualifier("catalogo") JdbcClient cat, @Qualifier("core") JdbcClient core,
                              @Qualifier("catalogoDs") DataSource catDs, @Qualifier("coreDs") DataSource coreDs) {
        this.cat = cat; this.core = core; this.catDs = catDs; this.coreDs = coreDs;
    }

    // ---------------- Conexión + fragmentos ----------------
    @GetMapping("/estado")
    Map<String, Object> estado() {
        Map<String, Object> c = base("Supabase", "Catálogo", "Productos, contenido de páginas y configuración de la tienda", cat, catDs);
        Map<String, Object> r = base("Render", "Core", "Usuarios, pedidos, favoritos, notificaciones y costos de envío", core, coreDs);
        if (Boolean.TRUE.equals(c.get("conectada"))) c.put("fragmentos", fragmentosHorizontales());
        if (Boolean.TRUE.equals(r.get("conectada"))) r.put("fragmentos", fragmentosVerticales());
        return Map.of("hora", Instant.now().toString(), "bases", List.of(c, r));
    }

    private Map<String, Object> base(String proveedor, String nombre, String descripcion, JdbcClient db, DataSource ds) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("proveedor", proveedor); m.put("nombre", nombre); m.put("descripcion", descripcion);
        long t0 = System.nanoTime();
        try {
            String info = db.sql("select current_database() || '|' || version()").query(String.class).single();
            m.put("latenciaMs", (System.nanoTime() - t0) / 1_000_000);
            String[] p = info.split("\\|", 2);
            m.put("conectada", true);
            m.put("baseDatos", p[0]);
            m.put("motor", p.length > 1 ? p[1].split(" on ")[0] : "PostgreSQL");
            m.put("migracion", migracion(db));
        } catch (Exception e) {
            m.put("conectada", false);
            m.put("error", "La base no respondió (" + e.getClass().getSimpleName() + ")");   // sin el mensaje: podría traer host o credenciales
        }
        m.put("host", host(ds));
        m.put("pool", pool(ds));
        return m;
    }

    private static String migracion(JdbcClient db) {
        try {
            return "V" + db.sql("select version from flyway_schema_history where success order by installed_rank desc limit 1")
                           .query(String.class).single();
        } catch (Exception e) { return null; }
    }

    private static String host(DataSource ds) {
        try {
            URI u = URI.create(((HikariDataSource) ds).getJdbcUrl().substring(5));   // quita "jdbc:" y nunca expone usuario ni clave
            return u.getHost() + ":" + (u.getPort() > 0 ? u.getPort() : 5432);
        } catch (Exception e) { return "—"; }
    }

    private static Map<String, Object> pool(DataSource ds) {
        Map<String, Object> m = new LinkedHashMap<>();
        try {
            HikariDataSource h = (HikariDataSource) ds;
            HikariPoolMXBean mx = h.getHikariPoolMXBean();
            m.put("max", h.getMaximumPoolSize());
            if (mx != null) { m.put("activas", mx.getActiveConnections()); m.put("libres", mx.getIdleConnections()); m.put("total", mx.getTotalConnections()); }
        } catch (Exception ignored) { }
        return m;
    }

    private List<Map<String, Object>> fragmentosHorizontales() {
        Map<String, Long> filas = new HashMap<>();
        try {
            for (Map<String, Object> f : cat.sql("select tableoid::regclass::text as f, count(*) as n from productos group by 1").query().listOfRows())
                filas.put(String.valueOf(f.get("f")).replace("public.", ""), ((Number) f.get("n")).longValue());
        } catch (Exception ignored) { }
        return List.of(
            frag("productos_hombre", "horizontal", "categoria = 'hombre'", filas.getOrDefault("productos_hombre", 0L)),
            frag("productos_mujer", "horizontal", "categoria = 'mujer'", filas.getOrDefault("productos_mujer", 0L)),
            frag("productos_otros", "horizontal", "cualquier otra categoría (fragmento por defecto)", filas.getOrDefault("productos_otros", 0L)));
    }

    private List<Map<String, Object>> fragmentosVerticales() {
        return List.of(
            frag("usuarios_perfil", "vertical", "id + datos de perfil (nombre, contacto, rol)", contar(core, "select count(*) from usuarios_perfil")),
            frag("usuarios_seguridad", "vertical", "id + credenciales (hash de contraseña, último acceso)", contar(core, "select count(*) from usuarios_seguridad")));
    }

    private static Map<String, Object> frag(String nombre, String tipo, String criterio, long filas) {
        return Map.of("nombre", nombre, "tipo", tipo, "criterio", criterio, "filas", filas);
    }

    private static long contar(JdbcClient db, String sql) {
        try { return db.sql(sql).query(Long.class).single(); } catch (Exception e) { return -1; }
    }

    // ---------------- Verificación de la fragmentación ----------------
    @GetMapping("/verificar")
    List<Map<String, Object>> verificar() {
        List<Map<String, Object>> r = new ArrayList<>();

        String sTotal = "select count(*) from productos";
        String sUnion = "select count(*) from (" + UNION_IDS + ") t";
        long total = contar(cat, sTotal), union = contar(cat, sUnion);
        r.add(check("Completitud horizontal", total >= 0 && total == union,
            "productos = " + total + " filas · unión de fragmentos = " + union,
            sUnion + ";  -- debe igualar a:  " + sTotal + ";"));

        String sDup = "select count(*) from (select id from (" + UNION_IDS + ") t group by id having count(*) > 1) d";
        long dup = contar(cat, sDup);
        r.add(check("Disjunción (ninguna fila en dos fragmentos)", dup == 0, dup < 0 ? "No se pudo ejecutar" : dup + " filas repetidas", sDup + ";"));

        String sOtros = "select count(*) from productos_otros where categoria in ('hombre','mujer')";
        long mal = contar(cat, sOtros);
        r.add(check("Criterio respetado en el fragmento por defecto", mal == 0, mal < 0 ? "No se pudo ejecutar" : mal + " filas mal ubicadas", sOtros + ";"));

        String sVista = "select count(*) from usuarios";
        String sJoin = "select count(*) from usuarios_perfil p join usuarios_seguridad s on s.id = p.id";
        String sPerfil = "select count(*) from usuarios_perfil";
        long vista = contar(core, sVista), join = contar(core, sJoin), perfil = contar(core, sPerfil);
        r.add(check("Reconstrucción vertical (JOIN)", vista >= 0 && vista == join && join == perfil,
            "usuarios = " + vista + " · perfil ⨝ seguridad = " + join + " · perfil = " + perfil,
            sJoin + ";  -- debe igualar a:  " + sPerfil + ";"));

        String sHuerf = "select count(*) from usuarios_perfil p left join usuarios_seguridad s on s.id = p.id where s.id is null";
        long huerf = contar(core, sHuerf);
        r.add(check("Sin perfiles huérfanos (perfil sin seguridad)", huerf == 0, huerf < 0 ? "No se pudo ejecutar" : huerf + " perfiles sin fila de seguridad", sHuerf + ";"));
        return r;
    }

    private static Map<String, Object> check(String titulo, boolean ok, String detalle, String sql) {
        return Map.of("titulo", titulo, "ok", ok, "detalle", detalle, "sql", sql);
    }
}
