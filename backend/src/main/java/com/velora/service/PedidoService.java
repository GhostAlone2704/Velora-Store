package com.velora.service;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;

import com.velora.model.Dtos.*;
import com.velora.repo.CatalogoRepo;
import com.velora.repo.CoreRepo;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Checkout entre DOS bases de datos (no existe una transacción que abarque ambas), por eso se usa
 * el patrón "saga": 1) reservar stock en Supabase  2) registrar el pedido (Pendiente de pago) en Render
 * 3) si el paso 2 falla, compensar devolviendo el stock.
 * El pago se confirma después (PagoService): si se aprueba el pedido sigue; si se rechaza, se cancela o vence,
 * se cancela el pedido y se devuelve el stock (PedidoEstadoService.cancelarImpago).
 * Los precios se recalculan SIEMPRE en el servidor: el navegador no es de fiar.
 */
@Service
public class PedidoService {

    private static final Set<String> TARJETAS = Set.of("Débito", "Crédito");

    private final CatalogoRepo catalogo;
    private final CoreRepo core;
    private final int minutosParaPagar;

    public PedidoService(CatalogoRepo catalogo, CoreRepo core, @Value("${app.pago.minutos:15}") int minutosParaPagar) {
        this.catalogo = catalogo;
        this.core = core;
        this.minutosParaPagar = minutosParaPagar;
    }

    private static ResponseStatusException error(String msg) { return new ResponseStatusException(BAD_REQUEST, msg); }

    public Pedido crear(NuevoPedido req, Long usuarioId) {
        Map<String, String> pago = validarPago(req.metodoPago(), req.datosPago());

        Map<Long, Producto> productos = catalogo
            .buscarVarios(req.items().stream().map(Linea::productoId).collect(Collectors.toSet()))
            .stream().collect(Collectors.toMap(Producto::id, Function.identity()));

        List<Item> items = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Linea l : req.items()) {
            Producto p = productos.get(l.productoId());
            if (p == null || !p.activo()) throw error("El producto " + l.productoId() + " ya no está disponible");
            if (!p.tallas().isEmpty() && (l.talla() == null || !p.tallas().contains(l.talla()))) {
                throw error("Selecciona una talla válida para " + p.nombre());
            }
            BigDecimal unitario = p.precio().multiply(BigDecimal.valueOf(100L - p.descuento()))
                                   .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            String talla = p.tallas().isEmpty() ? null : l.talla();   // sin tallas (accesorios) no se guarda talla
            items.add(new Item(p.id(), p.nombre(), talla, l.cantidad(), unitario, p.imagen()));
            subtotal = subtotal.add(unitario.multiply(BigDecimal.valueOf(l.cantidad())));
        }

        BigDecimal envio = core.costoEnvio(req.cliente().departamento())
            .orElseThrow(() -> error("Departamento de envío no válido"));
        BigDecimal total = subtotal.add(envio);

        String doc = req.cliente().documento();
        boolean hayDoc = doc != null && !doc.isBlank();
        if (hayDoc && !doc.trim().matches("\\d{8}")) throw error("El DNI debe tener 8 dígitos");
        if (!hayDoc && total.compareTo(new BigDecimal("700")) >= 0) throw error("Para compras desde S/ 700 la boleta debe llevar el DNI del comprador");

        List<Item> reservados = new ArrayList<>();
        try {
            for (Item it : items) {                                              // 1) reservar stock (Supabase)
                if (!catalogo.descontarStock(it.productoId(), it.talla(), it.cantidad())) {
                    throw new ResponseStatusException(CONFLICT, "Stock insuficiente para " + it.nombre());
                }
                reservados.add(it);
            }
            return core.crearPedido(usuarioId, req.cliente(), req.metodoPago(), pago,   // 2) pedido "Pendiente de pago" (Render)
                                    subtotal, envio, total, items,
                                    UUID.randomUUID().toString(), minutosParaPagar);
        } catch (RuntimeException e) {
            for (Item it : reservados) {                                         // 3) compensación
                try { catalogo.devolverStock(it.productoId(), it.talla(), it.cantidad()); } catch (RuntimeException ignorada) { /* ver README: reconciliación */ }
            }
            throw e;
        }
    }

    /** Solo se aceptan los últimos 4 dígitos de la tarjeta o el número de Yape. Jamás el número completo ni el CVV. */
    private static Map<String, String> validarPago(String metodo, Map<String, String> datos) {
        Map<String, String> src = datos == null ? Map.of() : datos;
        if (TARJETAS.contains(metodo)) {
            String l4 = src.get("tarjetaTerminadaEn");
            if (l4 == null || !l4.matches("\\d{4}")) throw error("Datos de tarjeta inválidos");
            return Map.of("tarjetaTerminadaEn", l4);
        }
        if ("Yape".equals(metodo)) {
            String n = src.get("numeroYape");
            if (n == null || !n.matches("\\d{9}")) throw error("Número de Yape inválido (9 dígitos)");
            return Map.of("numeroYape", n);
        }
        throw error("Método de pago no válido");
    }
}
