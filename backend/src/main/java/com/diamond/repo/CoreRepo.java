package com.diamond.repo;

import com.diamond.model.Dtos.*;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Acceso a la base de RENDER: usuarios, favoritos, pedidos, notificaciones y envíos.
 * "usuarios" está fragmentada verticalmente: se LEE desde la vista "usuarios" (JOIN de los fragmentos)
 * y se ESCRIBE en usuarios_perfil / usuarios_seguridad.
 */
@Repository
public class CoreRepo {

    public record Cuenta(Usuario usuario, String hash) {}

    private final JdbcClient db;
    private final ObjectMapper json;

    public CoreRepo(@Qualifier("core") JdbcClient db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp t = rs.getTimestamp(col);
        return t == null ? null : t.toInstant();
    }

    // =====================================================================
    // USUARIOS
    // =====================================================================
    private static final RowMapper<Usuario> USUARIO = (rs, n) -> new Usuario(
        rs.getLong("id"), rs.getString("nombre"), rs.getString("apellido"), rs.getString("telefono"),
        rs.getString("email"), rs.getString("rol"), instant(rs, "ultimo_acceso"));

    public List<Usuario> usuarios() {
        return db.sql("select * from usuarios order by id").query(USUARIO).list();
    }

    public Optional<Usuario> usuario(long id) {
        return db.sql("select * from usuarios where id = :id").param("id", id).query(USUARIO).optional();
    }

    public Optional<Cuenta> cuenta(String email) {
        return db.sql("select * from usuarios where lower(email) = lower(:e)").param("e", email.trim())
                 .query((rs, n) -> new Cuenta(USUARIO.mapRow(rs, n), rs.getString("password_hash"))).optional();
    }

    /** Fragmentación vertical: el alta escribe en AMBOS fragmentos dentro de una sola transacción. */
    @Transactional("coreTx")
    public Usuario crearUsuario(String nombre, String apellido, String telefono, String email, String hash, String rol) {
        long id = db.sql("""
            insert into usuarios_perfil(nombre, apellido, telefono, email, rol)
            values (:n, :a, :t, :e, :r) returning id""")
          .param("n", nombre == null ? "" : nombre).param("a", apellido == null ? "" : apellido)
          .param("t", telefono == null ? "" : telefono).param("e", email.trim().toLowerCase())
          .param("r", rol).query(Long.class).single();
        db.sql("insert into usuarios_seguridad(id, password_hash) values (:id, :h)")
          .param("id", id).param("h", hash).update();
        return usuario(id).orElseThrow();
    }

    /** hash == null → no cambia la contraseña. */
    @Transactional("coreTx")
    public Optional<Usuario> actualizarUsuario(long id, String nombre, String apellido, String telefono,
                                               String email, String rol, String hash) {
        int n = db.sql("""
            update usuarios_perfil set nombre = :n, apellido = :a, telefono = :t, email = :e, rol = :r
            where id = :id""")
          .param("n", nombre == null ? "" : nombre).param("a", apellido == null ? "" : apellido)
          .param("t", telefono == null ? "" : telefono).param("e", email.trim().toLowerCase())
          .param("r", rol).param("id", id).update();
        if (n == 0) return Optional.empty();
        if (hash != null) cambiarPassword(id, hash);
        return usuario(id);
    }

    public void actualizarPerfil(long id, String nombre, String apellido, String telefono) {
        db.sql("update usuarios_perfil set nombre = :n, apellido = :a, telefono = :t where id = :id")
          .param("n", nombre == null ? "" : nombre).param("a", apellido == null ? "" : apellido)
          .param("t", telefono == null ? "" : telefono).param("id", id).update();
    }

    public void cambiarPassword(long id, String hash) {
        db.sql("update usuarios_seguridad set password_hash = :h where id = :id").param("h", hash).param("id", id).update();
    }

    public void registrarAcceso(long id) {
        db.sql("update usuarios_seguridad set ultimo_acceso = now() where id = :id").param("id", id).update();
    }

    public boolean eliminarUsuario(long id) {
        return db.sql("delete from usuarios_perfil where id = :id").param("id", id).update() > 0;
    }

    public boolean hayAdmin() {
        return db.sql("select exists(select 1 from usuarios_perfil where rol = 'admin')").query(Boolean.class).single();
    }

    // =====================================================================
    // FAVORITOS
    // =====================================================================
    public List<Long> favoritos(long usuarioId) {
        return db.sql("select producto_id from favoritos where usuario_id = :u order by producto_id")
                 .param("u", usuarioId).query(Long.class).list();
    }

    /** @return true si quedó marcado como favorito, false si se quitó. */
    @Transactional("coreTx")
    public boolean alternarFavorito(long usuarioId, long productoId) {
        int borrados = db.sql("delete from favoritos where usuario_id = :u and producto_id = :p")
                         .param("u", usuarioId).param("p", productoId).update();
        if (borrados > 0) return false;
        db.sql("insert into favoritos(usuario_id, producto_id) values (:u, :p) on conflict do nothing")
          .param("u", usuarioId).param("p", productoId).update();
        return true;
    }

    // =====================================================================
    // ENVÍO
    // =====================================================================
    public Optional<BigDecimal> costoEnvio(String departamento) {
        return db.sql("select costo from costos_envio where departamento = :d")
                 .param("d", departamento).query(BigDecimal.class).optional();
    }

    public Map<String, BigDecimal> costosEnvio() {
        Map<String, BigDecimal> out = new LinkedHashMap<>();
        db.sql("select departamento, costo from costos_envio order by departamento")
          .query((rs, n) -> Map.entry(rs.getString(1), rs.getBigDecimal(2))).list()
          .forEach(e -> out.put(e.getKey(), e.getValue()));
        return out;
    }

    // =====================================================================
    // PEDIDOS
    // =====================================================================
    /** Pedido + ítems + notificación en UNA transacción (todo vive en la base de Render). */
    @Transactional("coreTx")
    public Pedido crearPedido(Long usuarioId, Cliente cliente, String metodoPago, Map<String, String> datosPago,
                              BigDecimal subtotal, BigDecimal envio, BigDecimal total, List<Item> items) {
        Map<String, Object> fila = db.sql("""
            insert into pedidos(numero, usuario_id, cliente, metodo_pago, datos_pago, subtotal, envio, total)
            values ('VLR-' || nextval('pedido_numero_seq'), :u, cast(:cli as jsonb), :m, cast(:dp as jsonb), :s, :e, :t)
            returning id, numero""")
          .param("u", usuarioId).param("cli", toJson(cliente)).param("m", metodoPago)
          .param("dp", toJson(datosPago)).param("s", subtotal).param("e", envio).param("t", total)
          .query().singleRow();
        long id = ((Number) fila.get("id")).longValue();

        for (Item it : items) {
            db.sql("""
                insert into pedido_items(pedido_id, producto_id, nombre, talla, cantidad, precio_unitario, imagen)
                values (:p, :pid, :n, :t, :c, :pu, :i)""")
              .param("p", id).param("pid", it.productoId()).param("n", it.nombre()).param("t", it.talla())
              .param("c", it.cantidad()).param("pu", it.precioUnitario()).param("i", it.imagen()).update();
        }
        notificar("venta", "Nueva venta registrada: " + fila.get("numero"));
        return pedido(id).orElseThrow();
    }

    private RowMapper<Pedido> pedidoMapper() {
        return (rs, n) -> new Pedido(
            rs.getLong("id"), rs.getString("numero"), (Long) rs.getObject("usuario_id"),
            leer(rs.getString("cliente"), Cliente.class), rs.getString("metodo_pago"),
            leer(rs.getString("datos_pago"), new TypeReference<Map<String, Object>>() {}),
            rs.getBigDecimal("subtotal"), rs.getBigDecimal("envio"), rs.getBigDecimal("total"),
            rs.getString("estado"), instant(rs, "creado_en"), List.of());
    }

    public Optional<Pedido> pedido(long id) {
        List<Pedido> r = conItems(db.sql("select * from pedidos where id = :id").param("id", id).query(pedidoMapper()).list());
        return r.stream().findFirst();
    }

    public List<Pedido> pedidosDeUsuario(long usuarioId) {
        return conItems(db.sql("select * from pedidos where usuario_id = :u order by creado_en desc")
                          .param("u", usuarioId).query(pedidoMapper()).list());
    }

    public List<Pedido> pedidos() {
        return conItems(db.sql("select * from pedidos order by creado_en desc limit 500").query(pedidoMapper()).list());
    }

    public boolean eliminarPedido(long id) {
        return db.sql("delete from pedidos where id = :id").param("id", id).update() > 0;
    }

    private record ItemFila(long pedidoId, Item item) {}

    /** Carga los ítems de todos los pedidos con UNA sola consulta (evita N+1). */
    private List<Pedido> conItems(List<Pedido> pedidos) {
        if (pedidos.isEmpty()) return pedidos;
        List<Long> ids = pedidos.stream().map(Pedido::id).toList();
        Map<Long, List<Item>> porPedido = db.sql("select * from pedido_items where pedido_id in (:ids) order by id")
            .param("ids", ids)
            .query((rs, n) -> new ItemFila(rs.getLong("pedido_id"), new Item(
                rs.getLong("producto_id"), rs.getString("nombre"), rs.getString("talla"),
                rs.getInt("cantidad"), rs.getBigDecimal("precio_unitario"), rs.getString("imagen"))))
            .list().stream().collect(Collectors.groupingBy(ItemFila::pedidoId,
                Collectors.mapping(ItemFila::item, Collectors.toList())));
        return pedidos.stream().map(p -> new Pedido(p.id(), p.numero(), p.usuarioId(), p.cliente(), p.metodoPago(),
            p.datosPago(), p.subtotal(), p.envio(), p.total(), p.estado(), p.fecha(),
            porPedido.getOrDefault(p.id(), List.of()))).toList();
    }

    // =====================================================================
    // NOTIFICACIONES
    // =====================================================================
    public void notificar(String tipo, String mensaje) {
        db.sql("insert into notificaciones(tipo, mensaje) values (:t, :m)").param("t", tipo).param("m", mensaje).update();
    }

    public List<Notificacion> notificaciones() {
        return db.sql("select * from notificaciones order by creado_en desc limit 100")
            .query((rs, n) -> new Notificacion(rs.getLong("id"), rs.getString("tipo"), rs.getString("mensaje"),
                rs.getBoolean("leida"), instant(rs, "creado_en"))).list();
    }

    public void marcarLeida(long id) {
        db.sql("update notificaciones set leida = true where id = :id").param("id", id).update();
    }

    public void marcarTodasLeidas() {
        db.sql("update notificaciones set leida = true where not leida").update();
    }

    // =====================================================================
    // DASHBOARD (agregados calculados en SQL, no en el navegador)
    // =====================================================================
    public Map<String, Object> resumen() {
        Map<String, Object> out = new LinkedHashMap<>(db.sql("""
            select count(*) as pedidos,
                   coalesce(sum(total), 0) as ingresos,
                   count(*) filter (where cast(creado_en at time zone 'America/Lima' as date)
                                        = cast(now() at time zone 'America/Lima' as date)) as "pedidosHoy",
                   coalesce(sum(total) filter (where cast(creado_en at time zone 'America/Lima' as date)
                                        = cast(now() at time zone 'America/Lima' as date)), 0) as "ingresosHoy",
                   (select count(*) from usuarios) as usuarios,
                   (select count(*) from notificaciones where not leida) as "noLeidas"
            from pedidos""").query().singleRow());
        out.put("ventas7d", db.sql("""
            select to_char(creado_en at time zone 'America/Lima', 'YYYY-MM-DD') as dia,
                   count(*) as pedidos, sum(total) as total
            from pedidos where creado_en >= now() - interval '7 days'
            group by 1 order by 1""").query().listOfRows());
        out.put("topProductos", db.sql("""
            select producto_id as id, nombre, sum(cantidad) as vendidos
            from pedido_items group by producto_id, nombre order by vendidos desc limit 5""").query().listOfRows());
        return out;
    }


    // =====================================================================
    // PANEL DE ADMINISTRACIÓN (agregados calculados en SQL)
    // =====================================================================
    public static final java.util.Set<String> ESTADOS = java.util.Set.of("En proceso", "Enviado", "Completado", "Cancelado");

    public boolean cambiarEstado(long id, String estado) {
        return db.sql("update pedidos set estado = :e where id = :id").param("e", estado).param("id", id).update() > 0;
    }

    public long noLeidas() {
        return db.sql("select count(*) from notificaciones where not leida").query(Long.class).single();
    }

    /** Ingresos y pedidos del período actual y del anterior (mismo número de días). */
    public Map<String, Object> totalesPeriodo(int dias) {
        return db.sql("""
            select coalesce(sum(total) filter (where creado_en >= now() - make_interval(days => :d)), 0) as ing_act,
                   coalesce(sum(total) filter (where creado_en >= now() - make_interval(days => :d2)
                                                 and creado_en < now() - make_interval(days => :d)), 0) as ing_prev,
                   count(*) filter (where creado_en >= now() - make_interval(days => :d)) as ped_act,
                   count(*) filter (where creado_en >= now() - make_interval(days => :d2)
                                      and creado_en < now() - make_interval(days => :d)) as ped_prev
            from pedidos where estado <> 'Cancelado'""")
          .param("d", dias).param("d2", dias * 2).query().singleRow();
    }

    /** El período dividido en 12 tramos (del más antiguo al más reciente): base de las miniaturas de cada tarjeta. */
    public List<Map<String, Object>> pedidosPorTramo(int dias) {
        return db.sql("""
            select g as tramo, coalesce(sum(p.total), 0) as ingresos, count(p.id) as pedidos
            from generate_series(0, 11) g
            left join pedidos p on p.estado <> 'Cancelado'
                 and p.creado_en >= now() - make_interval(days => :d)
                 and 11 - least(11, floor(extract(epoch from (now() - p.creado_en)) / 86400.0 / (:d / 12.0))) = g
            group by g order by g""").param("d", dias).query().listOfRows();
    }

    public Map<String, Object> totalesUsuarios(int dias) {
        return db.sql("""
            select count(*) as total, count(*) filter (where creado_en < now() - make_interval(days => :d)) as al_inicio
            from usuarios_perfil""").param("d", dias).query().singleRow();
    }

    public List<Map<String, Object>> usuariosPorTramo(int dias) {
        return db.sql("""
            select g as tramo, count(u.id) as nuevos
            from generate_series(0, 11) g
            left join usuarios_perfil u on u.creado_en >= now() - make_interval(days => :d)
                 and 11 - least(11, floor(extract(epoch from (now() - u.creado_en)) / 86400.0 / (:d / 12.0))) = g
            group by g order by g""").param("d", dias).query().listOfRows();
    }

    /** Ventas por día (hora de Lima), incluyendo los días sin ventas. */
    public List<Map<String, Object>> ventasDiarias(int dias) {
        return db.sql("""
            select to_char(d, 'YYYY-MM-DD') as dia, coalesce(sum(p.total), 0) as total
            from generate_series(cast(cast(now() at time zone 'America/Lima' as date) - (:s - 1) as timestamp),
                                 cast(cast(now() at time zone 'America/Lima' as date) as timestamp), interval '1 day') d
            left join pedidos p on p.estado <> 'Cancelado'
                 and cast(p.creado_en at time zone 'America/Lima' as date) = cast(d as date)
            group by d order by d""").param("s", dias).query().listOfRows();
    }

    public List<Map<String, Object>> pedidosRecientes(int n) {
        return db.sql("""
            select p.id, p.numero, p.creado_en as fecha, p.estado, p.total, i.nombre as producto, i.imagen
            from pedidos p
            left join lateral (select nombre, imagen from pedido_items where pedido_id = p.id order by id limit 1) i on true
            order by p.creado_en desc limit :n""").param("n", n).query().listOfRows();
    }

    public List<Map<String, Object>> masVendidos(int dias, int n) {
        return db.sql("""
            select i.producto_id as id, max(i.nombre) as nombre, max(i.imagen) as imagen, sum(i.cantidad) as vendidos
            from pedido_items i join pedidos p on p.id = i.pedido_id
            where p.estado <> 'Cancelado' and p.creado_en >= now() - make_interval(days => :d)
            group by i.producto_id order by vendidos desc, i.producto_id limit :n""")
          .param("d", dias).param("n", n).query().listOfRows();
    }

    // =====================================================================
    // JSON
    // =====================================================================
    private String toJson(Object o) {
        try { return json.writeValueAsString(o == null ? Map.of() : o); }
        catch (JsonProcessingException e) { throw new IllegalArgumentException("JSON inválido", e); }
    }

    private <T> T leer(String s, Class<T> tipo) {
        try { return json.readValue(s, tipo); }
        catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }

    private <T> T leer(String s, TypeReference<T> tipo) {
        try { return json.readValue(s, tipo); }
        catch (JsonProcessingException e) { throw new IllegalStateException(e); }
    }
}
