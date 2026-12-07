package com.velora.web;

import com.velora.model.Dtos.CambioDevolucion;
import com.velora.model.Dtos.Devolucion;
import com.velora.repo.DevolucionRepo;
import com.velora.service.DevolucionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

/** Gestión de devoluciones (rol ADMIN exigido en Security.java por el prefijo /api/admin). */
@RestController
@RequestMapping("/api/admin/devoluciones")
public class AdminDevolucionController {

    private final DevolucionRepo repo;
    private final DevolucionService servicio;

    public AdminDevolucionController(DevolucionRepo repo, DevolucionService servicio) {
        this.repo = repo;
        this.servicio = servicio;
    }

    @GetMapping
    List<Devolucion> todas() { return repo.todas(); }

    @PutMapping("/{id}/estado")
    Devolucion cambiarEstado(@PathVariable long id, @Valid @RequestBody CambioDevolucion req, @AuthenticationPrincipal Jwt jwt) {
        return servicio.cambiarEstado(id, req.estado(), req.nota(), "admin:" + jwt.getClaimAsString("email"));
    }
}
