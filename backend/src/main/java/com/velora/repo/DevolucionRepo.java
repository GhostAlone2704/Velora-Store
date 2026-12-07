package com.velora.repo;

import com.velora.model.Dtos.Devolucion;
import com.velora.model.Dtos.ItemDevolucion;
import com.velora.model.Dtos.Pedido;
import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** Devoluciones, sus ítems y notas de crédito. Viven en la base de RENDER, junto a los pedidos. */
@Repository
public class DevolucionRepo {

    /** Estados que "consumen" unidades del pedido: una devolución rechazada libera lo que había pedido. */
    private static final String ESTADOS_ACTIVOS = "('Solicitada', 'Aprobada', 'Completada')";

    private final JdbcClient db;

    public DevolucionRepo(@Qualifier("core") JdbcClient db) { this.db = db; }

    private static Instant instant(ResultSet rs, String col) throws SQLException {
        Timestamp t = rs.getTimestamp(col);
        return t == null ? null : t.toInstant();
    }

    /** Clave de una línea del pedido. Dentro de un pedido, producto + talla es único (así llega del carrito). */
    public static String clave(Long productoId, String talla) { return productoId + "|" + (talla == null ? "" : talla); }

    // ------------------------------------------------------------------ lectura
    private static final String SELECT = """
        select d.*, p.numero as pedido_numero, coalesce(p.cliente ->> 'nombre', '') as cliente_nombre,
               nc.serie as nc_serie, nc.correlativo as nc_correlativo
        from devoluciones d
        join pedidos p on p.id = d.pedido_id
        left join notas_credito nc on nc.devolucion_id = d.id
        """;

    private List<Devolucion> conItems(List<Devolucion> lista) {
        if (lista.isEmpty()) return lista;
        List<Long> ids = lista.stream().map(Devolucion::id).toList();
        record Fila(long devolucionId, ItemDevolucion item) {}
        Map<Long, List<ItemDevolucion>> porDev = db.sql("select * from devolucion_items where devolucion_id in (:ids) order by id")
            .param("ids", ids)
            .query((rs, n) -> new Fila(rs.getLong("devolucion_id"), new ItemDevolucion(rs.getLong("producto_id"), rs.getString("nombre"),
                rs.getString("talla"), rs.getInt("cantidad"), rs.getBigDecimal("precio_unitario"), rs.getString("imagen"))))
            .list().stream().collect(Collectors.groupingBy(Fila::devolucionId, Collectors.mapping(Fila::item, Collectors.toList())));
        return lista.stream().map(d -> new Devolucion(d.id(), d.numero(), d.pedidoId(), d.pedidoNumero(), d.clienteNombre(), d.estado(),
            d.motivo(), d.comentario(), d.reembolso(), d.notaCredito(), d.notaAdmin(), d.fecha(), d.resueltaEn(), d.completadaEn(),
            porDev.getOrDefault(d.id(), List.of()))).toList();
    }

    private static Devolucion mapear(ResultSet rs, int n) throws SQLException {
        String nc = rs.getString("nc_serie") == null ? null : rs.getString("nc_serie") + "-" + String.format("%08d", rs.getInt("nc_correlativo"));
        return new Devolucion(rs.getLong("id"), rs.getString("numero"), rs.getLong("pedido_id"), rs.getString("pedido_numero"),
            rs.getString("cliente_nombre"), rs.getString("estado"), rs.getString("motivo"), rs.getString("comentario"),
            rs.getBigDecimal("reembolso"), nc, rs.getString("nota_admin"), instant(rs, "creado_en"), instant(rs, "resuelto_en"),
            instant(rs, "completado_en"), List.of());
    }

    public Optional<Devolucion> buscar(long id) {
        return conItems(db.sql(SELECT + "where d.id = :id").param("id", id).query(DevolucionRepo::mapear).list()).stream().findFirst();
    }

    public List<Devolucion> deUsuario(long usuarioId) {
        return conItems(db.sql(SELECT + "where d.usuario_id = :u order by d.creado_en desc").param("u", usuarioId)
                          .query(DevolucionRepo::mapear).list());
    }

    public List<Devolucion> todas() {
        return conItems(db.sql(SELECT + "order by d.creado_en desc limit 500").query(DevolucionRepo::mapear).list());
    }

    /** Unidades ya pedidas en devolución (no rechazadas) por línea del pedido: clave = producto|talla. */
    public Map<String, Integer> cantidadesDevueltas(long pedidoId) {
        Map<String, Integer> out = new HashMap<>();
        db.sql("select i.producto_id, i.talla, cast(sum(i.cantidad) as int) as cantidad "
             + "from devolucion_items i join devoluciones d on d.id = i.devolucion_id "
             + "where d.pedido_id = :p and d.estado in " + ESTADOS_ACTIVOS + " "
             + "group by i.producto_id, i.talla")
          .param("p", pedidoId)
          .query((rs, n) -> Map.entry(clave(rs.getLong("producto_id"), rs.getString("talla")), rs.getInt("cantidad")))
          .list().forEach(e -> out.put(e.getKey(), e.getValue()));
        return out;
    }

    /** Fecha en que el pedido pasó a "Completado" (entregado); desde ahí corre el plazo de devolución. */
    public Optional<Instant> entregadoEn(long pedidoId) {
        return db.sql("select creado_en from pedido_historial where pedido_id = :p and estado = 'Completado' order by creado_en desc, id desc limit 1")
                 .param("p", pedidoId).query((rs, n) -> rs.getTimestamp(1).toInstant()).optional();
    }

    // ------------------------------------------------------------------ escritura
    /**
     * Bloquea la fila del pedido hasta el COMMIT de la transacción que llama (DevolucionService.solicitar), para que dos
     * solicitudes simultáneas no puedan devolver más unidades de las compradas.
     */
    public void bloquearPedido(long pedidoId) {
        db.sql("select 1 from pedidos where id = :p for update").param("p", pedidoId).query().listOfRows();
    }

    @Transactional("coreTx")
    public Devolucion crear(Pedido pedido, String motivo, String comentario, List<ItemDevolucion> lineas) {
        BigDecimal reembolso = lineas.stream().map(l -> l.precioUnitario().multiply(BigDecimal.valueOf(l.cantidad())))
                                     .reduce(BigDecimal.ZERO, BigDecimal::add);
        Map<String, Object> fila = db.sql("""
            insert into devoluciones(numero, pedido_id, usuario_id, motivo, comentario, reembolso)
            values ('DEV-' || nextval('devolucion_numero_seq'), :p, :u, :m, :c, :r)
            returning id, numero""")
          .param("p", pedido.id()).param("u", pedido.usuarioId()).param("m", motivo).param("c", comentario).param("r", reembolso)
          .query().singleRow();
        long id = ((Number) fila.get("id")).longValue();
        for (ItemDevolucion l : lineas) {
            db.sql("""
                insert into devolucion_items(devolucion_id, producto_id, nombre, talla, cantidad, precio_unitario, imagen)
                values (:d, :pid, :n, :t, :c, :pu, :i)""")
              .param("d", id).param("pid", l.productoId()).param("n", l.nombre()).param("t", l.talla())
              .param("c", l.cantidad()).param("pu", l.precioUnitario()).param("i", l.imagen()).update();
        }
        db.sql("insert into notificaciones(tipo, mensaje) values ('devolucion', :m)")
          .param("m", "Solicitud de devolución " + fila.get("numero") + " del pedido " + pedido.numero()).update();
        return buscar(id).orElseThrow();
    }

    /** Solicitada→Aprobada/Rechazada o Aprobada→Rechazada. UPDATE condicional: solo si sigue en el estado "desde". */
    public boolean resolver(long id, String desde, String hacia, String nota) {
        return db.sql("""
            update devoluciones set estado = :h, nota_admin = coalesce(:n, nota_admin), resuelto_en = now()
            where id = :id and estado = :d""")
          .param("h", hacia).param("n", nota).param("id", id).param("d", desde).update() > 0;
    }

    /**
     * Aprobada→Completada (la mercadería llegó y se revisó): cierra la devolución y emite la NOTA DE CRÉDITO
     * con correlativo sin saltos (el UPDATE de la serie bloquea la fila hasta el COMMIT, igual que la boleta).
     * @return el número de la nota de crédito, o vacío si la devolución ya no estaba "Aprobada".
     */
    @Transactional("coreTx")
    public Optional<String> completar(long id, String nota) {
        int n = db.sql("""
            update devoluciones set estado = 'Completada', completado_en = now(), nota_admin = coalesce(:n, nota_admin)
            where id = :id and estado = 'Aprobada'""").param("n", nota).param("id", id).update();
        if (n == 0) return Optional.empty();
        int correlativo = db.sql("update series_comprobante set ultimo = ultimo + 1 where serie = 'BC01' returning ultimo")
                            .query(Integer.class).single();
        db.sql("""
            insert into notas_credito(devolucion_id, serie, correlativo, total)
            select id, 'BC01', cast(:c as int), reembolso from devoluciones where id = :id""")
          .param("c", correlativo).param("id", id).update();
        return Optional.of("BC01-" + String.format("%08d", correlativo));
    }
}
