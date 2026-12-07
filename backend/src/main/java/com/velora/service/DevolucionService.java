package com.velora.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.velora.model.Dtos.*;
import com.velora.repo.CatalogoRepo;
import com.velora.repo.DevolucionRepo;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Proceso de devolución:
 *   Solicitada → Aprobada → Completada     (cliente solicita · admin aprueba · admin confirma la recepción)
 *             ↘ Rechazada ↙
 * Reglas: solo pedidos "Completado", dentro del plazo (app.devolucion.dias desde la entrega) y sin exceder las unidades
 * compradas. Al COMPLETAR, en Render se cierra la devolución y se emite la nota de crédito (una transacción) y luego en
 * Supabase se repone el stock (segunda fase de la saga; si fallara se registra RECONCILIAR, igual que al cancelar un pedido).
 */
@Service
public class DevolucionService {

    private static final Logger log = LoggerFactory.getLogger(DevolucionService.class);

    public static final Set<String> MOTIVOS = Set.of("Talla incorrecta", "Producto defectuoso", "Llegó dañado", "No es lo que esperaba", "Otro");

    /** Estado actual → estados a los que puede pasar el administrador. Completada y Rechazada son finales. */
    public static final Map<String, Set<String>> TRANSICIONES = Map.of(
        "Solicitada", Set.of("Aprobada", "Rechazada"),
        "Aprobada", Set.of("Completada", "Rechazada"),
        "Completada", Set.of(),
        "Rechazada", Set.of());

    private final DevolucionRepo repo;
    private final CatalogoRepo catalogo;
    private final int dias;

    public DevolucionService(DevolucionRepo repo, CatalogoRepo catalogo, @Value("${app.devolucion.dias:7}") int dias) {
        this.repo = repo;
        this.catalogo = catalogo;
        this.dias = dias;
    }

    private static ResponseStatusException error(org.springframework.http.HttpStatus s, String msg) { return new ResponseStatusException(s, msg); }

    // ------------------------------------------------------------ elegibilidad
    /** Qué se puede devolver de un pedido y hasta cuándo (la usa la pantalla del cliente y la propia solicitud). */
    public Elegibilidad elegibilidad(Pedido p) {
        Map<String, Integer> devueltas = repo.cantidadesDevueltas(p.id());
        List<ItemDevolvible> items = new ArrayList<>();
        boolean quedan = false;
        for (Item it : p.items()) {
            int ya = devueltas.getOrDefault(DevolucionRepo.clave(it.productoId(), it.talla()), 0);
            int disponible = Math.max(0, it.cantidad() - ya);
            quedan |= disponible > 0;
            items.add(new ItemDevolvible(it.productoId(), it.nombre(), it.talla(), it.imagen(), it.precioUnitario(), it.cantidad(), ya, disponible));
        }
        if (!"Completado".equals(p.estado())) {
            return new Elegibilidad(false, "Solo se pueden devolver pedidos ya entregados (estado Completado).", null, items);
        }
        Instant entregado = repo.entregadoEn(p.id()).orElse(p.fecha());
        Instant vence = entregado.plus(Duration.ofDays(dias));
        if (Instant.now().isAfter(vence)) {
            return new Elegibilidad(false, "El plazo de devolución (" + dias + " días desde la entrega) ya venció.", vence, items);
        }
        if (!quedan) return new Elegibilidad(false, "Todos los productos de este pedido ya tienen una devolución.", vence, items);
        return new Elegibilidad(true, null, vence, items);
    }

    // --------------------------------------------------------------- solicitar
    /** Valida y registra la solicitud en UNA transacción (con el pedido bloqueado para evitar doble devolución simultánea). */
    @Transactional("coreTx")
    public Devolucion solicitar(Pedido p, NuevaDevolucion req) {
        if (!MOTIVOS.contains(req.motivo())) throw error(BAD_REQUEST, "Selecciona un motivo de devolución válido");
        repo.bloquearPedido(p.id());
        Elegibilidad e = elegibilidad(p);
        if (!e.elegible()) throw error(CONFLICT, e.razon());

        Map<String, ItemDevolvible> porClave = new LinkedHashMap<>();
        e.items().forEach(i -> porClave.put(DevolucionRepo.clave(i.productoId(), i.talla()), i));

        Map<String, Integer> pedidas = new LinkedHashMap<>();
        for (LineaDevolucion l : req.items()) pedidas.merge(DevolucionRepo.clave(l.productoId(), blank(l.talla())), l.cantidad(), Integer::sum);

        List<ItemDevolucion> lineas = new ArrayList<>();
        for (Map.Entry<String, Integer> en : pedidas.entrySet()) {
            ItemDevolvible i = porClave.get(en.getKey());
            if (i == null) throw error(BAD_REQUEST, "Uno de los productos no pertenece a este pedido");
            if (en.getValue() > i.disponible()) {
                throw error(CONFLICT, "Solo puedes devolver " + i.disponible() + " unidad(es) de " + i.nombre() + (i.talla() == null ? "" : " (" + i.talla() + ")"));
            }
            lineas.add(new ItemDevolucion(i.productoId(), i.nombre(), i.talla(), en.getValue(), i.precioUnitario(), i.imagen()));
        }
        String comentario = req.comentario() == null || req.comentario().isBlank() ? null : req.comentario().trim();
        return repo.crear(p, req.motivo(), comentario, lineas);
    }

    private static String blank(String s) { return s == null || s.isBlank() ? null : s; }

    // --------------------------------------------------------- resolver (admin)
    public Devolucion cambiarEstado(long id, String nuevo, String nota, String actor) {
        Devolucion d = repo.buscar(id).orElseThrow(() -> error(NOT_FOUND, "Devolución no encontrada"));
        if (nuevo == null || !TRANSICIONES.containsKey(nuevo)) throw error(BAD_REQUEST, "Estado de devolución no válido");
        if (d.estado().equals(nuevo)) return d;
        if (!TRANSICIONES.get(d.estado()).contains(nuevo)) {
            throw error(CONFLICT, "No se puede pasar una devolución de \"" + d.estado() + "\" a \"" + nuevo + "\"");
        }
        String notaLimpia = blank(nota == null ? null : nota.trim());
        if ("Rechazada".equals(nuevo) && notaLimpia == null) throw error(BAD_REQUEST, "Indica el motivo del rechazo para que el cliente lo vea");

        if ("Completada".equals(nuevo)) {
            if (repo.completar(id, notaLimpia).isEmpty()) throw error(CONFLICT, "La devolución cambió de estado mientras la editabas. Recarga e inténtalo de nuevo");
            reponerStock(d);                                                          // fase 2 (Supabase)
        } else if (!repo.resolver(id, d.estado(), nuevo, notaLimpia)) {
            throw error(CONFLICT, "La devolución cambió de estado mientras la editabas. Recarga e inténtalo de nuevo");
        }
        log.info("{} · devolución {}: {} → {}", actor, d.numero(), d.estado(), nuevo);
        return repo.buscar(id).orElseThrow();
    }

    private void reponerStock(Devolucion d) {
        for (ItemDevolucion it : d.items()) {
            try {
                catalogo.devolverStock(it.productoId(), it.talla(), it.cantidad());
            } catch (RuntimeException e) {
                log.error("RECONCILIAR: devolución {} completada pero no se repuso el stock del producto {} (x{})",
                          d.numero(), it.productoId(), it.cantidad(), e);
            }
        }
    }
}
