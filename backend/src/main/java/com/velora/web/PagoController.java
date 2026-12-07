package com.velora.web;

import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.velora.model.Dtos.ConfirmarPago;
import com.velora.model.Dtos.Pedido;
import com.velora.model.Dtos.PagoVista;
import com.velora.repo.CoreRepo;
import com.velora.service.PagoService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Pago de un pedido: ver estado, confirmar con el código de verificación o cancelar. Solo su dueño (ver: también el admin). */
@RestController
@RequestMapping("/api/pedidos/{id}/pago")
public class PagoController {

    private final CoreRepo core;
    private final PagoService pagos;

    public PagoController(CoreRepo core, PagoService pagos) {
        this.core = core;
        this.pagos = pagos;
    }

    /** Si el pedido no es del usuario responde 404 (no revela que existe). */
    private Pedido propio(long pedidoId, Jwt jwt, boolean permitirAdmin) {
        Pedido p = core.pedido(pedidoId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        boolean admin = permitirAdmin && "admin".equals(jwt.getClaimAsString("rol"));
        if (!admin && (p.usuarioId() == null || p.usuarioId() != Long.parseLong(jwt.getSubject()))) {
            throw new ResponseStatusException(NOT_FOUND, "Pedido no encontrado");
        }
        return p;
    }

    @GetMapping
    PagoVista ver(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        propio(id, jwt, true);
        return pagos.vista(id);
    }

    @PostMapping("/confirmar")
    PagoVista confirmar(@PathVariable long id, @Valid @RequestBody ConfirmarPago req, @AuthenticationPrincipal Jwt jwt) {
        propio(id, jwt, false);
        return pagos.confirmar(id, req.codigo());
    }

    @PostMapping("/cancelar")
    PagoVista cancelar(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        propio(id, jwt, false);
        return pagos.cancelar(id);
    }
}
