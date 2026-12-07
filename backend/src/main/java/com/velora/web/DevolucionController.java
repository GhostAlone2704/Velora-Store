package com.velora.web;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.velora.model.Dtos.*;
import com.velora.repo.CoreRepo;
import com.velora.repo.DevolucionRepo;
import com.velora.service.DevolucionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Devoluciones del cliente autenticado (solo sobre sus propios pedidos). */
@RestController
@RequestMapping("/api")
public class DevolucionController {

    private final CoreRepo core;
    private final DevolucionRepo repo;
    private final DevolucionService servicio;

    public DevolucionController(CoreRepo core, DevolucionRepo repo, DevolucionService servicio) {
        this.core = core;
        this.repo = repo;
        this.servicio = servicio;
    }

    private Pedido propio(long pedidoId, Jwt jwt) {
        Pedido p = core.pedido(pedidoId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        if (p.usuarioId() == null || p.usuarioId() != Long.parseLong(jwt.getSubject())) throw new ResponseStatusException(NOT_FOUND, "Pedido no encontrado");
        return p;
    }

    @GetMapping("/devoluciones/mias")
    List<Devolucion> mias(@AuthenticationPrincipal Jwt jwt) { return repo.deUsuario(Long.parseLong(jwt.getSubject())); }

    /** Qué unidades de un pedido se pueden devolver todavía y hasta cuándo. */
    @GetMapping("/pedidos/{id}/devolvible")
    Elegibilidad devolvible(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) { return servicio.elegibilidad(propio(id, jwt)); }

    @PostMapping("/pedidos/{id}/devolucion")
    @ResponseStatus(CREATED)
    Devolucion solicitar(@PathVariable long id, @Valid @RequestBody NuevaDevolucion req, @AuthenticationPrincipal Jwt jwt) {
        return servicio.solicitar(propio(id, jwt), req);
    }
}
