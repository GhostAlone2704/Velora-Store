package com.velora.service;

import com.velora.repo.CoreRepo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Barrido periódico: los pedidos cuyo pago no se confirmó a tiempo se cancelan y su stock vuelve al catálogo.
 * (Aunque el servidor estuviera apagado, al volver a arrancar el primer barrido libera lo que quedó reservado.)
 */
@Component
public class PagoExpiracion {

    private static final Logger log = LoggerFactory.getLogger(PagoExpiracion.class);

    private final CoreRepo core;
    private final PagoService pagos;

    public PagoExpiracion(CoreRepo core, PagoService pagos) {
        this.core = core;
        this.pagos = pagos;
    }

    @Scheduled(initialDelayString = "${app.pago.barrido-inicial-ms:20000}", fixedDelayString = "${app.pago.barrido-ms:60000}")
    void barrer() {
        try {
            for (long pedidoId : core.pedidosConPagoVencido()) {
                try {
                    pagos.venceSiCorresponde(pedidoId);
                    log.info("Pago vencido: pedido {} cancelado y stock devuelto", pedidoId);
                } catch (RuntimeException e) {
                    log.warn("No se pudo vencer el pago del pedido {}", pedidoId, e);
                }
            }
        } catch (RuntimeException e) {
            log.warn("Barrido de pagos vencidos falló (se reintenta en el próximo ciclo)", e);
        }
    }
}
