package com.velora.repo;

import com.velora.model.Dtos.Producto;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Acceso a la base de SUPABASE: catálogo, contenido editable y datos de tienda. */
@Repository
public class CatalogoRepo {

    private final JdbcClient db;
    private final ObjectMapper json;

    public CatalogoRepo(@Qualifier("catalogo") JdbcClient db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    // ---------- Productos ----------
    private static List<String> arr(ResultSet rs, String col) throws SQLException {
        Array a = rs.getArray(col);
        return a == null ? List.of() : List.of((String[]) a.getArray());
    }

    private static final RowMapper<Producto> MAPPER = (rs, n) -> new Producto(
        rs.getLong("id"), rs.getString("nombre"), rs.getString("categoria"), rs.getString("tipo"), rs.getBigDecimal("precio"),
        rs.getInt("stock"), rs.getString("color_principal"), rs.getString("material"), rs.getString("diseno"),
        rs.getString("cuidados"), rs.getString("descripcion"), rs.getString("imagen"),
        arr(rs, "galeria"), arr(rs, "tallas"), rs.getBoolean("nuevo"), rs.getBoolean("destacado"),
        rs.getInt("descuento"), rs.getBoolean("activo"), stockTallas(rs.getString("stock_tallas")));

    private static final ObjectMapper LECTOR = new ObjectMapper();

    private static Map<String, Integer> stockTallas(String jsonb) {
        try {
            return jsonb == null ? Map.of() : LECTOR.readValue(jsonb, new TypeReference<LinkedHashMap<String, Integer>>() {});
        } catch (JsonProcessingException e) {
            return Map.of();
        }
    }

    public List<Producto> listar(boolean soloActivos) {
        return db.sql("select * from productos " + (soloActivos ? "where activo " : "") + "order by id")
                 .query(MAPPER).list();
    }

    public Optional<Producto> buscar(long id) {
        return db.sql("select * from productos where id = :id").param("id", id).query(MAPPER).optional();
    }

    public List<Producto> buscarVarios(Collection<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return db.sql("select * from productos where id in (:ids)").param("ids", ids).query(MAPPER).list();
    }

    private Map<String, Object> params(Producto p) {
        Map<String, Object> m = new HashMap<>();
        m.put("nombre", p.nombre());
        m.put("categoria", p.categoria().trim().toLowerCase());
        m.put("tipo", p.tipo().trim().toLowerCase());
        m.put("precio", p.precio());
        List<String> tallas = p.tallas() == null ? List.of() : p.tallas();
        Map<String, Integer> porTalla = new LinkedHashMap<>();
        for (String t : tallas) porTalla.put(t, Math.max(0, p.stockTallas() == null ? 0 : p.stockTallas().getOrDefault(t, 0)));
        // con tallas, "stock" es la suma de las tallas; sin tallas (accesorios) se respeta el stock enviado
        m.put("stock", tallas.isEmpty() ? p.stock() : porTalla.values().stream().mapToInt(Integer::intValue).sum());
        m.put("stockTallas", toJson(porTalla));
        m.put("color", p.colorPrincipal());
        m.put("material", p.material());
        m.put("diseno", p.diseno());
        m.put("cuidados", p.cuidados());
        m.put("descripcion", p.descripcion());
        m.put("imagen", p.imagen());
        m.put("galeria", toJson(p.galeria() == null ? List.of() : p.galeria()));
        m.put("tallas", toJson(p.tallas() == null ? List.of() : p.tallas()));
        m.put("nuevo", p.nuevo());
        m.put("destacado", p.destacado());
        m.put("descuento", p.descuento());
        m.put("activo", p.activo());
        return m;
    }

    // Los arrays viajan como JSON y se convierten a text[] en SQL: evita depender del driver.
    private static final String ARR_GALERIA = "array(select jsonb_array_elements_text(cast(:galeria as jsonb)))";
    private static final String ARR_TALLAS = "array(select jsonb_array_elements_text(cast(:tallas as jsonb)))";

    public Producto crear(Producto p) {
        long id = db.sql("""
            insert into productos(nombre,categoria,tipo,precio,stock,color_principal,material,diseno,cuidados,descripcion,
                                  imagen,galeria,tallas,nuevo,destacado,descuento,activo,stock_tallas)
            values (:nombre,:categoria,:tipo,:precio,:stock,:color,:material,:diseno,:cuidados,:descripcion,
                    :imagen,""" + ARR_GALERIA + "," + ARR_TALLAS + """
                    ,:nuevo,:destacado,:descuento,:activo,cast(:stockTallas as jsonb))
            returning id""").params(params(p)).query(Long.class).single();
        return buscar(id).orElseThrow();
    }

    public Optional<Producto> actualizar(long id, Producto p) {
        int n = db.sql("""
            update productos set nombre=:nombre, categoria=:categoria, tipo=:tipo, precio=:precio, stock=:stock,
              color_principal=:color, material=:material, diseno=:diseno, cuidados=:cuidados,
              descripcion=:descripcion, imagen=:imagen, galeria=""" + ARR_GALERIA + ", tallas=" + ARR_TALLAS + """
              , nuevo=:nuevo, destacado=:destacado, descuento=:descuento, activo=:activo,
              stock_tallas=cast(:stockTallas as jsonb)
            where id=:id""").params(params(p)).param("id", id).update();
        return n == 0 ? Optional.empty() : buscar(id);
    }

    public boolean eliminar(long id) {
        return db.sql("delete from productos where id = :id").param("id", id).update() > 0;
    }

    // ---------- Stock (UPDATE condicional = atómico, evita vender de más) ----------
    /**
     * Descuenta stock de forma atómica (un solo UPDATE condicional: nunca queda negativo).
     * Con talla: baja el stock de ESA talla y el total. Sin talla (accesorios): solo el total.
     */
    public boolean descontarStock(long id, String talla, int cantidad) {
        if (talla == null || talla.isBlank()) {
            return db.sql("update productos set stock = stock - :c where id = :id and activo and stock >= :c")
                     .param("c", cantidad).param("id", id).update() == 1;
        }
        return db.sql("""
            update productos set
              stock_tallas = jsonb_set(stock_tallas, array[cast(:t as text)],
                                       to_jsonb(coalesce((stock_tallas ->> cast(:t as text))::int, 0) - cast(:c as int))),
              stock = stock - cast(:c as int)
            where id = :id and activo and coalesce((stock_tallas ->> cast(:t as text))::int, 0) >= cast(:c as int)""")
            .param("t", talla).param("c", cantidad).param("id", id).update() == 1;
    }

    /** Devuelve stock (cancelaciones, devoluciones). Si la talla ya no existe en el producto, no se repone nada. */
    public void devolverStock(long id, String talla, int cantidad) {
        if (talla == null || talla.isBlank()) {
            db.sql("update productos set stock = stock + :c where id = :id").param("c", cantidad).param("id", id).update();
            return;
        }
        db.sql("""
            update productos set
              stock_tallas = jsonb_set(stock_tallas, array[cast(:t as text)],
                                       to_jsonb((stock_tallas ->> cast(:t as text))::int + cast(:c as int))),
              stock = stock + cast(:c as int)
            where id = :id and (stock_tallas ->> cast(:t as text)) is not null""")
          .param("t", talla).param("c", cantidad).param("id", id).update();
    }

    // ---------- Contenido editable (landing / shop) ----------
    private record Fila(String pagina, String clave, String valor) {}

    public Map<String, Map<String, Object>> contenido() {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        List<Fila> filas = db.sql("select pagina, clave, cast(valor as text) as valor from contenido_paginas")
            .query((rs, n) -> new Fila(rs.getString("pagina"), rs.getString("clave"), rs.getString("valor"))).list();
        for (Fila f : filas) {
            out.computeIfAbsent(f.pagina(), k -> new LinkedHashMap<>()).put(f.clave(), fromJson(f.valor()));
        }
        return out;
    }

    public void guardarContenido(String pagina, String clave, Object valor) {
        db.sql("""
            insert into contenido_paginas(pagina, clave, valor) values (:p, :c, cast(:v as jsonb))
            on conflict (pagina, clave) do update set valor = excluded.valor""")
          .param("p", pagina).param("c", clave).param("v", toJson(valor)).update();
    }

    /** Restablece textos: una clave concreta o, con clave == null, todos los de la página. Devuelve cuántos borró. */
    public int borrarContenido(String pagina, String clave) {
        if (clave == null) return db.sql("delete from contenido_paginas where pagina = :p").param("p", pagina).update();
        return db.sql("delete from contenido_paginas where pagina = :p and clave = :c").param("p", pagina).param("c", clave).update();
    }

    // ---------- Datos de la tienda ----------
    public static final Set<String> CLAVES_CONFIG = Set.of("nombreTienda", "whatsapp", "instagram", "facebook");

    public Map<String, String> config() {
        Map<String, String> out = new LinkedHashMap<>();
        db.sql("select clave, valor from config_tienda order by clave")
          .query((rs, n) -> Map.entry(rs.getString("clave"), rs.getString("valor"))).list()
          .forEach(e -> out.put(e.getKey(), e.getValue()));
        return out;
    }

    public void guardarConfig(Map<String, String> datos) {
        datos.forEach((k, v) -> {
            if (CLAVES_CONFIG.contains(k)) {
                db.sql("""
                    insert into config_tienda(clave, valor) values (:k, :v)
                    on conflict (clave) do update set valor = excluded.valor""")
                  .param("k", k).param("v", v == null ? "" : v).update();
            }
        });
    }

    // ---------- Para el dashboard ----------
    public Map<String, Object> resumen() {
        return db.sql("""
            select count(*) as productos,
                   count(*) filter (where stock < 5 and activo) as "stockBajo"
            from productos""").query().singleRow();
    }


    // ---------- Para el panel de administración ----------
    public Map<String, Object> totalesProductos(int dias) {
        return db.sql("""
            select count(*) filter (where activo) as total,
                   count(*) filter (where activo and creado_en < now() - make_interval(days => :d)) as al_inicio
            from productos""").param("d", dias).query().singleRow();
    }

    public List<Map<String, Object>> productosPorTramo(int dias) {
        return db.sql("""
            select g as tramo, count(p.id) as nuevos
            from generate_series(0, 11) g
            left join productos p on p.activo and p.creado_en >= now() - make_interval(days => :d)
                 and 11 - least(11, floor(extract(epoch from (now() - p.creado_en)) / 86400.0 / (:d / 12.0))) = g
            group by g order by g""").param("d", dias).query().listOfRows();
    }

    public List<Producto> destacadosRecientes(int n) {
        return db.sql("select * from productos where activo order by destacado desc, id desc limit :n")
                 .param("n", n).query(MAPPER).list();
    }

    // ---------- JSON ----------
    private String toJson(Object o) {
        try { return json.writeValueAsString(o); }
        catch (JsonProcessingException e) { throw new IllegalArgumentException("JSON inválido", e); }
    }

    private Object fromJson(String s) {
        try { return json.readValue(s, Object.class); }
        catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }
}
