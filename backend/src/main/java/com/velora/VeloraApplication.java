package com.velora;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling   // barrido de pagos vencidos (PagoExpiracion)
public class VeloraApplication {
    public static void main(String[] args) {
        SpringApplication.run(VeloraApplication.class, args);
    }
}
