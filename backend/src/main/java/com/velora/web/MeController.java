package com.velora.web;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.velora.model.Dtos.*;
import com.velora.repo.CoreRepo;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Zona del cliente autenticado: perfil, favoritos y sus pedidos. */
@RestController
@RequestMapping("/api")
public class MeController {

    private final CoreRepo core;
    private final PasswordEncoder encoder;

    public MeController(CoreRepo core, PasswordEncoder encoder) {
        this.core = core;
        this.encoder = encoder;
    }

    private static long id(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }

    @GetMapping("/me")
    Usuario me(@AuthenticationPrincipal Jwt jwt) {
        return core.usuario(id(jwt)).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Usuario no encontrado"));
    }

    @PutMapping("/me")
    Usuario actualizar(@AuthenticationPrincipal Jwt jwt, @RequestBody PerfilUpd req) {
        Usuario actual = me(jwt);
        if (req.passwordNueva() != null && !req.passwordNueva().isBlank()) {
            if (req.passwordNueva().length() < 6) throw new ResponseStatusException(BAD_REQUEST, "La nueva contraseña debe tener al menos 6 caracteres");
            var cuenta = core.cuenta(actual.email()).orElseThrow();
            if (!encoder.matches(req.passwordActual() == null ? "" : req.passwordActual(), cuenta.hash())) {
                throw new ResponseStatusException(BAD_REQUEST, "La contraseña actual es incorrecta");
            }
            core.cambiarPassword(actual.id(), encoder.encode(req.passwordNueva()));
        }
        core.actualizarPerfil(actual.id(), req.nombre(), req.apellido(), req.telefono());
        return me(jwt);
    }

    @GetMapping("/favoritos")
    List<Long> favoritos(@AuthenticationPrincipal Jwt jwt) { return core.favoritos(id(jwt)); }

    @PostMapping("/favoritos/{productoId}")
    Map<String, Boolean> alternarFavorito(@AuthenticationPrincipal Jwt jwt, @PathVariable long productoId) {
        return Map.of("favorito", core.alternarFavorito(id(jwt), productoId));
    }

    @GetMapping("/pedidos/mios")
    List<Pedido> misPedidos(@AuthenticationPrincipal Jwt jwt) { return core.pedidosDeUsuario(id(jwt)); }

    /** Devuelve el pedido solo a su dueño o a un administrador (si no, 404 para no revelar que existe). */
    private Pedido pedidoAutorizado(long pedidoId, Jwt jwt) {
        Pedido p = core.pedido(pedidoId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Pedido no encontrado"));
        boolean admin = "admin".equals(jwt.getClaimAsString("rol"));
        if (!admin && (p.usuarioId() == null || p.usuarioId() != id(jwt))) throw new ResponseStatusException(NOT_FOUND, "Pedido no encontrado");
        return p;
    }

    /** Línea de tiempo de un pedido (dueño o administrador). */
    @GetMapping("/pedidos/{id}/historial")
    List<Evento> historial(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        pedidoAutorizado(id, jwt);
        return core.historial(id);
    }

    /** Boleta del pedido con sus ítems (dueño o administrador). */
    @GetMapping("/pedidos/{id}/comprobante")
    Boleta comprobante(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        Pedido p = pedidoAutorizado(id, jwt);
        Comprobante c = core.comprobante(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Comprobante no encontrado"));
        return new Boleta(c, p);
    }
}
