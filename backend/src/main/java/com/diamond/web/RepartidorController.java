package com.diamond.web;

import static org.springframework.http.HttpStatus.*;

import com.diamond.model.Dtos.Pedido;
import com.diamond.repo.CoreRepo;
import java.util.List;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Entregas del repartidor (rol REPARTIDOR exigido en Security.java). */
@RestController
@RequestMapping("/api/repartidor")
public class RepartidorController {

    private final CoreRepo core;

    public RepartidorController(CoreRepo core) { this.core = core; }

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
    void entregar(@PathVariable long id) {
        boolean porEntregar = core.pedidos().stream().anyMatch(p -> p.id() == id && "Enviado".equals(p.estado()));
        if (!porEntregar) throw new ResponseStatusException(CONFLICT, "El pedido no está pendiente de entrega");
        core.cambiarEstado(id, "Completado");
    }
}
