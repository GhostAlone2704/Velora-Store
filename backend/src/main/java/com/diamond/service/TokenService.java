package com.diamond.service;

import com.diamond.model.Dtos.Usuario;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class TokenService {

    private final JwtEncoder encoder;
    private final long horas;

    public TokenService(JwtEncoder encoder, @Value("${app.jwt.horas}") long horas) {
        this.encoder = encoder;
        this.horas = horas;
    }

    public String emitir(Usuario u) {
        Instant ahora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .subject(String.valueOf(u.id()))
            .claim("rol", u.rol())
            .claim("email", u.email())
            .issuedAt(ahora)
            .expiresAt(ahora.plus(horas, ChronoUnit.HOURS))
            .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
}
