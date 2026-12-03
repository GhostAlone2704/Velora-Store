package com.diamond.service;

import com.diamond.repo.CoreRepo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Crea el primer administrador desde variables de entorno (sin contraseñas escritas en el código). */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final CoreRepo core;
    private final PasswordEncoder encoder;
    private final String email;
    private final String password;

    public AdminBootstrap(CoreRepo core, PasswordEncoder encoder,
                          @Value("${app.admin.email}") String email, @Value("${app.admin.password}") String password) {
        this.core = core;
        this.encoder = encoder;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() || password.isBlank() || core.hayAdmin()) return;
        core.crearUsuario("Administrador", "Velora", "", email, encoder.encode(password), "admin");
        log.info("Administrador inicial creado: {}", email);
    }
}
