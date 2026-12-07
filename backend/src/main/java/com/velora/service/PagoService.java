package com.velora.service;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.PAYMENT_REQUIRED;

import com.velora.model.Dtos.Pago;
import com.velora.model.Dtos.PagoVista;
import com.velora.model.Dtos.Pedido;
import com.velora.repo.CoreRepo;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import javax.crypto.Mac;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Pasarela de pago SIMULADA con confirmación en dos pasos (no se procesa ningún cobro real):
 *   1) el checkout crea el pedido "Pendiente de pago" con el stock reservado y un plazo para pagar;
 *   2) el cliente confirma con un código de verificación de 6 dígitos (el "SMS del banco" / la aprobación de Yape).
 * Desenlaces: aprobado (el pedido pasa a "En proceso" y se emite la boleta) o rechazado / cancelado / vencido
 * (el pedido se cancela y el stock vuelve al catálogo).
 *
 * El código NO se guarda: se deriva con HMAC de la "semilla" del pago y la clave del servidor. En modo demostración
 * (app.pago.demo=true) la API lo muestra para poder probar sin un SMS real; con demo=false jamás sale del servidor.
 * Para probar un rechazo del banco, usa una tarjeta que termine en {@value #TARJETA_RECHAZADA}.
 */
@Service
public class PagoService {

    public static final String TARJETA_RECHAZADA = "0002";

    private final CoreRepo core;
    private final PedidoEstadoService estados;
    private final SecretKey clave;
    private final boolean demo;

    public PagoService(CoreRepo core, PedidoEstadoService estados, SecretKey jwtKey, @Value("${app.pago.demo:true}") boolean demo) {
        this.core = core;
        this.estados = estados;
        this.clave = jwtKey;
        this.demo = demo;
    }

    private static ResponseStatusException error(org.springframework.http.HttpStatus s, String msg) { return new ResponseStatusException(s, msg); }

    // ---------------------------------------------------------------- consulta
    /** Estado actual del pago. Si ya venció, lo cierra aquí mismo (no hace falta esperar al barrido programado). */
    public PagoVista vista(long pedidoId) {
        venceSiCorresponde(pedidoId);
        Pedido pedido = core.pedido(pedidoId).orElseThrow(() -> error(NOT_FOUND, "Pedido no encontrado"));
        Pago pago = pagoDe(pedidoId);
        String codigoDemo = demo && "Pendiente".equals(pago.estado()) ? codigo(pago) : null;
        return new PagoVista(pedido, pago, codigoDemo);
    }

    // ------------------------------------------------------------ confirmación
    public PagoVista confirmar(long pedidoId, String codigoIngresado) {
        venceSiCorresponde(pedidoId);
        Pedido pedido = core.pedido(pedidoId).orElseThrow(() -> error(NOT_FOUND, "Pedido no encontrado"));
        Pago pago = pagoDe(pedidoId);
        if (!"Pendiente".equals(pago.estado())) {
            throw error(CONFLICT, "Este pago ya fue procesado (" + minuscula(pago.estado()) + ")" + (pago.motivo() == null ? "" : ": " + pago.motivo()));
        }

        // 1) el código debe coincidir (comparación en tiempo constante); 3 fallos y se rechaza el pago
        String ingresado = codigoIngresado == null ? "" : codigoIngresado.trim();
        if (!MessageDigest.isEqual(ingresado.getBytes(UTF_8), codigo(pago).getBytes(UTF_8))) {
            int intentos = core.registrarIntentoFallido(pago.id()).orElseThrow(() -> error(CONFLICT, "El pago ya no está pendiente"));
            if (intentos >= CoreRepo.MAX_INTENTOS_PAGO) {
                estados.cancelarImpago(pedidoId, "Rechazado", "Demasiados códigos incorrectos", "sistema");
                throw error(CONFLICT, "Superaste los " + CoreRepo.MAX_INTENTOS_PAGO + " intentos: el pago fue rechazado y el pedido cancelado. Vuelve a comprar.");
            }
            int quedan = CoreRepo.MAX_INTENTOS_PAGO - intentos;
            throw error(BAD_REQUEST, "Código incorrecto. Te " + (quedan == 1 ? "queda 1 intento." : "quedan " + quedan + " intentos."));
        }

        // 2) regla de la pasarela simulada: una tarjeta terminada en 0002 es rechazada por el banco
        Object terminada = pedido.datosPago() == null ? null : pedido.datosPago().get("tarjetaTerminadaEn");
        if (TARJETA_RECHAZADA.equals(terminada)) {
            estados.cancelarImpago(pedidoId, "Rechazado", "Tarjeta rechazada por el banco (fondos insuficientes)", "sistema");
            throw error(PAYMENT_REQUIRED, "El banco rechazó la tarjeta (fondos insuficientes). El pedido fue cancelado y el stock liberado; puedes volver a comprar con otro medio de pago.");
        }

        // 3) aprobado: pago + pedido + historial + boleta, atómico
        if (!core.aprobarPago(pedidoId)) throw error(CONFLICT, "El plazo para pagar venció o el pago ya fue procesado");
        return vista(pedidoId);
    }

    // ---------------------------------------------------------- cancelación
    /** El cliente abandona el pago: se cancela el pedido y se libera el stock. */
    public PagoVista cancelar(long pedidoId) {
        venceSiCorresponde(pedidoId);
        Pago pago = pagoDe(pedidoId);
        if (!"Pendiente".equals(pago.estado())) throw error(CONFLICT, "Este pago ya no se puede cancelar (" + minuscula(pago.estado()) + ")");
        estados.cancelarImpago(pedidoId, "Rechazado", "Pago cancelado por el cliente", "cliente");
        return vista(pedidoId);
    }

    // ------------------------------------------------------------ vencimiento
    /** Cancela el pedido si su pago sigue pendiente pasado el plazo. Lo usan las consultas y el barrido programado. */
    public void venceSiCorresponde(long pedidoId) {
        core.pago(pedidoId).filter(p -> "Pendiente".equals(p.estado()) && !p.expiraEn().isAfter(Instant.now()))
            .ifPresent(p -> estados.cancelarImpago(pedidoId, "Expirado", "El pago no se confirmó dentro del plazo", "sistema"));
    }

    // ---------------------------------------------------------------- interno
    private Pago pagoDe(long pedidoId) {
        return core.pago(pedidoId).orElseThrow(() -> error(NOT_FOUND, "Este pedido no tiene un pago registrado"));
    }

    private static String minuscula(String s) { return s.toLowerCase(); }

    /** Código de 6 dígitos derivado de la semilla del pago (HMAC-SHA256 con la clave del servidor). */
    private String codigo(Pago pago) {
        String semilla = core.semillaPago(pago.id()).orElseThrow(() -> error(NOT_FOUND, "Pago no encontrado"));
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(clave);
            byte[] h = mac.doFinal(semilla.getBytes(UTF_8));
            int n = (((h[0] & 0x7f) << 24) | ((h[1] & 0xff) << 16) | ((h[2] & 0xff) << 8) | (h[3] & 0xff)) % 1_000_000;
            return String.format("%06d", n);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo generar el código de verificación", e);
        }
    }
}
