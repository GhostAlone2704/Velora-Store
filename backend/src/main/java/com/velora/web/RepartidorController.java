package com.velora.web;

import static org.springframework.http.HttpStatus.*;

import com.velora.model.Dtos.Pedido;
import com.velora.repo.CoreRepo;
import com.velora.service.PedidoEstadoService;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Entregas del repartidor (rol REPARTIDOR exigido en Security.java). */
@RestController
@RequestMapping("/api/repartidor")
public class RepartidorController {

    private final CoreRepo core;
    private final PedidoEstadoService estados;

    public RepartidorController(CoreRepo core, PedidoEstadoService estados) { this.core = core; this.estados = estados; }

    /** Pedidos que el administrador ya despachó ("Enviado") y esperan entrega. */
    @GetMapping("/pedidos")
    List<Pedido> porEntregar() {
        return core.pedidos().stream().filter(p -> "Enviado".equals(p.estado())).toList();
    }

    /** Últimas entregas ya realizadas ("Completado"), las más recientes primero. */
    @GetMapping("/historial")
    List<Pedido> historial() {
        return core.pedidos().stream().filter(p -> "Completado".equals(p.estado())).limit(8).toList();
    }

    /** Enviado → Completado. No permite tocar pedidos en otro estado. */
    @PutMapping("/pedidos/{id}/entregar")
    @ResponseStatus(NO_CONTENT)
    void entregar(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        boolean porEntregar = core.pedidos().stream().anyMatch(p -> p.id() == id && "Enviado".equals(p.estado()));
        if (!porEntregar) throw new ResponseStatusException(CONFLICT, "El pedido no está pendiente de entrega");
        estados.cambiar(id, "Completado", "repartidor:" + jwt.getClaimAsString("email"));
    }
}
