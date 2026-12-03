package com.diamond.web;

import com.diamond.model.Dtos.*;
import com.diamond.repo.CatalogoRepo;
import com.diamond.repo.CoreRepo;
import java.math.BigDecimal;
import com.diamond.service.PedidoService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Endpoints abiertos: catálogo, contenido de la web y compra (también como invitado). */
@RestController
@RequestMapping("/api")
public class PublicController {

    // El catálogo cambia poco: 60 s de caché reducen las consultas a Supabase (plan gratuito).
    private static final CacheControl CACHE = CacheControl.maxAge(60, TimeUnit.SECONDS).cachePublic();

    private final CatalogoRepo catalogo;
    private final CoreRepo core;
    private final PedidoService pedidos;

    public PublicController(CatalogoRepo catalogo, CoreRepo core, PedidoService pedidos) {
        this.catalogo = catalogo;
        this.core = core;
        this.pedidos = pedidos;
    }

    @GetMapping("/productos")
    ResponseEntity<List<Producto>> productos() {
        return ResponseEntity.ok().cacheControl(CACHE).body(catalogo.listar(true));
    }

    @GetMapping("/productos/{id}")
    Producto producto(@PathVariable long id) {
        return catalogo.buscar(id).filter(Producto::activo)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no encontrado"));
    }

    @GetMapping("/contenido")
    ResponseEntity<Map<String, Map<String, Object>>> contenido() {
        // Sin caché: los textos que edita el administrador deben verse en segundos, no al cabo de un minuto.
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(catalogo.contenido());
    }

    @GetMapping("/config-tienda")
    ResponseEntity<Map<String, String>> config() {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(catalogo.config());
    }

    @GetMapping("/envios")
    ResponseEntity<Map<String, BigDecimal>> envios() {
        return ResponseEntity.ok().cacheControl(CACHE).body(core.costosEnvio());
    }

    @PostMapping("/pedidos")
    @ResponseStatus(HttpStatus.CREATED)
    Pedido comprar(@Valid @RequestBody NuevoPedido req, @AuthenticationPrincipal Jwt jwt) {
        return pedidos.crear(req, Long.valueOf(jwt.getSubject()));
    }
}
