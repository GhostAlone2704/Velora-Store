package com.diamond.web;

import static org.springframework.http.HttpStatus.*;

import com.diamond.model.Dtos.*;
import com.diamond.repo.CoreRepo;
import com.diamond.service.TokenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final CoreRepo core;
    private final PasswordEncoder encoder;
    private final TokenService tokens;

    public AuthController(CoreRepo core, PasswordEncoder encoder, TokenService tokens) {
        this.core = core;
        this.encoder = encoder;
        this.tokens = tokens;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AuthRes registro(@Valid @RequestBody Registro r) {
        if (core.cuenta(r.email()).isPresent()) throw new ResponseStatusException(CONFLICT, "Ya existe una cuenta con ese correo");
        Usuario u = core.crearUsuario(r.nombre(), r.apellido(), r.telefono(), r.email(), encoder.encode(r.password()), "user");
        core.notificar("usuario", "Nuevo usuario registrado: " + u.email());
        return new AuthRes(tokens.emitir(u), u);
    }

    @PostMapping("/login")
    AuthRes login(@Valid @RequestBody Login l) {
        var cuenta = core.cuenta(l.email())
            .filter(c -> encoder.matches(l.password(), c.hash()))
            .orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED, "Correo o contraseña incorrectos"));
        core.registrarAcceso(cuenta.usuario().id());
        Usuario u = core.usuario(cuenta.usuario().id()).orElseThrow();
        return new AuthRes(tokens.emitir(u), u);
    }
}
