package com.diamond.web;

import static org.springframework.http.HttpStatus.*;

import com.diamond.model.Dtos.*;
import com.diamond.repo.CatalogoRepo;
import com.diamond.repo.CoreRepo;
import com.diamond.service.PanelService;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Panel de administración (rol ADMIN exigido en Security.java). */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final CatalogoRepo catalogo;   // Supabase
    private final CoreRepo core;           // Render
    private final PasswordEncoder encoder;
    private final PanelService panel;

    public AdminController(CatalogoRepo catalogo, CoreRepo core, PasswordEncoder encoder, PanelService panel) {
        this.catalogo = catalogo;
        this.core = core;
        this.panel = panel;
        this.encoder = encoder;
    }

    private static ResponseStatusException noEncontrado(String que) { return new ResponseStatusException(NOT_FOUND, que + " no encontrado"); }

    // ---------------- Dashboard (combina las dos bases) ----------------
    @GetMapping("/dashboard")
    Map<String, Object> dashboard() {
        Map<String, Object> out = new LinkedHashMap<>(core.resumen());
        out.putAll(catalogo.resumen());
        out.put("recientes", catalogo.listar(false).stream()
            .sorted((a, b) -> Long.compare(b.id(), a.id())).limit(5).toList());
        return out;
    }

    /** Dashboard: tarjetas con variación, ventas por día, pedidos recientes y más vendidos. */
    @GetMapping("/panel")
    Map<String, Object> panel(@RequestParam(defaultValue = "30") int dias, @RequestParam(defaultValue = "30") int serie) {
        return panel.panel(dias, serie);
    }

    // ---------------- Productos ----------------
    @GetMapping("/productos")
    List<Producto> productos() { return catalogo.listar(false); }

    @PostMapping("/productos")
    @ResponseStatus(CREATED)
    Producto crearProducto(@Valid @RequestBody Producto p) { return catalogo.crear(p); }

    @PutMapping("/productos/{id}")
    Producto editarProducto(@PathVariable long id, @Valid @RequestBody Producto p) {
        return catalogo.actualizar(id, p).orElseThrow(() -> noEncontrado("Producto"));
    }

    @DeleteMapping("/productos/{id}")
    @ResponseStatus(NO_CONTENT)
    void borrarProducto(@PathVariable long id) {
        if (!catalogo.eliminar(id)) throw noEncontrado("Producto");
    }

    // ---------------- Usuarios ----------------
    @GetMapping("/usuarios")
    List<Usuario> usuarios() { return core.usuarios(); }

    @PostMapping("/usuarios")
    @ResponseStatus(CREATED)
    Usuario crearUsuario(@Valid @RequestBody UsuarioAdmin u) {
        if (u.password() == null || u.password().length() < 6) throw new ResponseStatusException(BAD_REQUEST, "La contraseña debe tener al menos 6 caracteres");
        return core.crearUsuario(u.nombre(), u.apellido(), u.telefono(), u.email(), encoder.encode(u.password()), u.rol() == null ? "user" : u.rol());
    }

    @PutMapping("/usuarios/{id}")
    Usuario editarUsuario(@PathVariable long id, @Valid @RequestBody UsuarioAdmin u) {
        String hash = (u.password() == null || u.password().isBlank()) ? null : encoder.encode(u.password());
        return core.actualizarUsuario(id, u.nombre(), u.apellido(), u.telefono(), u.email(), u.rol() == null ? "user" : u.rol(), hash)
                   .orElseThrow(() -> noEncontrado("Usuario"));
    }

    @DeleteMapping("/usuarios/{id}")
    @ResponseStatus(NO_CONTENT)
    void borrarUsuario(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        if (id == Long.parseLong(jwt.getSubject())) throw new ResponseStatusException(BAD_REQUEST, "No puedes eliminar tu propio usuario");
        if (!core.eliminarUsuario(id)) throw noEncontrado("Usuario");
    }

    // ---------------- Pedidos ----------------
    @GetMapping("/pedidos")
    List<Pedido> pedidos() { return core.pedidos(); }

    @DeleteMapping("/pedidos/{id}")
    @ResponseStatus(NO_CONTENT)
    void borrarPedido(@PathVariable long id) {
        if (!core.eliminarPedido(id)) throw noEncontrado("Pedido");
    }

    @PutMapping("/pedidos/{id}/estado")
    @ResponseStatus(NO_CONTENT)
    void cambiarEstado(@PathVariable long id, @RequestBody Map<String, String> cuerpo) {
        String estado = cuerpo.get("estado");
        if (estado == null || !CoreRepo.ESTADOS.contains(estado)) throw new ResponseStatusException(BAD_REQUEST, "Estado de pedido no válido");
        if (!core.cambiarEstado(id, estado)) throw noEncontrado("Pedido");
    }

    // ---------------- Notificaciones ----------------
    @GetMapping("/notificaciones/no-leidas")
    Map<String, Long> noLeidas() { return Map.of("n", core.noLeidas()); }

    @GetMapping("/notificaciones")
    List<Notificacion> notificaciones() { return core.notificaciones(); }

    @PostMapping("/notificaciones/leer")
    @ResponseStatus(NO_CONTENT)
    void leerTodas() { core.marcarTodasLeidas(); }

    @PostMapping("/notificaciones/{id}/leer")
    @ResponseStatus(NO_CONTENT)
    void leer(@PathVariable long id) { core.marcarLeida(id); }

    // ---------------- Contenido y datos de tienda ----------------
    @PutMapping("/contenido")
    @ResponseStatus(NO_CONTENT)
    void guardarContenido(@RequestBody List<ContenidoUpd> cambios) {
        for (ContenidoUpd c : cambios) {
            if (c.pagina() == null || c.pagina().isBlank() || c.clave() == null || c.clave().isBlank() || c.valor() == null)
                throw new ResponseStatusException(BAD_REQUEST, "Cambio de contenido inválido");
            if (c.pagina().length() > 40 || c.clave().length() > 80 || (c.valor() instanceof String t && t.length() > 500))
                throw new ResponseStatusException(BAD_REQUEST, "Texto demasiado largo");
            catalogo.guardarContenido(c.pagina(), c.clave(), c.valor());
        }
    }

    /** Restablece textos al valor original: ?pagina=tienda&clave=hero.titulo (uno) o ?pagina=tienda (todos). */
    @DeleteMapping("/contenido")
    @ResponseStatus(NO_CONTENT)
    void restablecerContenido(@RequestParam String pagina, @RequestParam(required = false) String clave) {
        catalogo.borrarContenido(pagina, clave);
    }

    @PutMapping("/config-tienda")
    @ResponseStatus(NO_CONTENT)
    void guardarConfig(@RequestBody Map<String, String> datos) { catalogo.guardarConfig(datos); }
}
