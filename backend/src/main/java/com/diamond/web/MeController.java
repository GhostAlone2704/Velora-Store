package com.diamond.web;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;

import com.diamond.model.Dtos.*;
import com.diamond.repo.CoreRepo;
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
}
