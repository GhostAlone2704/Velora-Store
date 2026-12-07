package com.velora.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.velora.model.Dtos.Item;
import com.velora.model.Dtos.Pedido;
import com.velora.repo.CatalogoRepo;
import com.velora.repo.CoreRepo;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * ÚNICO punto por donde cambia el estado de un pedido (admin y repartidor pasan por aquí).
 *   · Máquina de estados: solo se permiten las transiciones de TRANSICIONES.
 *   · Cancelar devuelve el stock al catálogo (Supabase): es la transacción COMPENSATORIA de la saga del checkout.
 *   · El cambio de estado y su registro en el historial son atómicos (base Render); la devolución de stock
 *     es la segunda fase (base Supabase). Si esa fase fallara, el estado ya quedó correcto y se registra el error
 *     para reconciliar a mano (no existe una transacción única entre dos bases).
 */
@Service
public class PedidoEstadoService {

    private static final Logger log = LoggerFactory.getLogger(PedidoEstadoService.class);

    /**
     * Estado actual → estados a los que puede pasar. Completado y Cancelado son finales.
     * "Pendiente de pago" → "En proceso" NO está aquí a propósito: solo lo hace la confirmación del pago (PagoService).
     */
    public static final Map<String, Set<String>> TRANSICIONES = Map.of(
        "Pendiente de pago", Set.of("Cancelado"),
        "En proceso", Set.of("Enviado", "Cancelado"),
        "Enviado",    Set.of("Completado", "Cancelado"),
        "Completado", Set.of(),
        "Cancelado",  Set.of());

    private final CoreRepo core;
    private final CatalogoRepo catalogo;

    public PedidoEstadoService(CoreRepo core, CatalogoRepo catalogo) {
        this.core = core;
        this.catalogo = catalogo;
    }

    public void cambiar(long id, String nuevo, String actor) {
        if (nuevo == null || !TRANSICIONES.containsKey(nuevo)) throw new ResponseStatusException(BAD_REQUEST, "Estado de pedido no válido");
        Pedido p = core.pedido(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        String actual = p.estado();
        if (actual.equals(nuevo)) return;                                           // sin cambios: nada que hacer
        if (!TRANSICIONES.get(actual).contains(nuevo)) {
            throw new ResponseStatusException(CONFLICT, "No se puede pasar un pedido de \"" + actual + "\" a \"" + nuevo + "\"");
        }
        boolean cancela = "Cancelado".equals(nuevo);
        String nota = cancela ? "Stock devuelto al catálogo" : null;
        if (!core.cambiarEstado(id, actual, nuevo, actor, nota)) {
            throw new ResponseStatusException(CONFLICT, "El pedido cambió de estado mientras lo editabas. Recarga e inténtalo de nuevo");
        }
        if (cancela) devolverStock(p);
    }

    /**
     * Pago rechazado, cancelado por el cliente o vencido: cierra el pago, cancela el pedido y devuelve el stock reservado
     * (compensación de la saga del checkout). Es idempotente: si el pago ya no estaba pendiente, no hace nada.
     * @return true si cerró el pago en esta llamada.
     */
    public boolean cancelarImpago(long pedidoId, String estadoPago, String motivo, String actor) {
        Pedido p = core.pedido(pedidoId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        if (!core.cancelarPorPago(pedidoId, estadoPago, motivo, actor)) return false;
        devolverStock(p);
        return true;
    }

    /** Solo se pueden eliminar pedidos terminados: borrar uno activo haría perder el stock que reservó. */
    public void eliminar(long id) {
        Pedido p = core.pedido(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        if (!TRANSICIONES.get(p.estado()).isEmpty()) {
            throw new ResponseStatusException(CONFLICT, "Cancela el pedido antes de eliminarlo (así se devuelve el stock)");
        }
        core.eliminarPedido(id);
    }

    private void devolverStock(Pedido p) {
        for (Item it : p.items()) {
            try {
                catalogo.devolverStock(it.productoId(), it.talla(), it.cantidad());
            } catch (RuntimeException e) {
                log.error("RECONCILIAR: pedido {} cancelado pero no se devolvió el stock del producto {} (x{})",
                          p.numero(), it.productoId(), it.cantidad(), e);
            }
        }
    }
}
