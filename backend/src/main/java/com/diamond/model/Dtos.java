package com.diamond.model;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Todos los objetos de entrada/salida de la API en un solo archivo. */
public final class Dtos {
    private Dtos() {}

    // ---- Catálogo (Supabase) ----
    public record Producto(
        Long id,
        @NotBlank String nombre,
        @NotBlank String categoria,
        @NotBlank @Pattern(regexp = "camisa|camiseta|vestido|pantalon|chaqueta|conjunto|anillo|joya|accesorio") String tipo,
        @NotNull @DecimalMin("0.0") BigDecimal precio,
        @Min(0) int stock,
        String colorPrincipal, String material, String diseno, String cuidados, String descripcion,
        String imagen, List<String> galeria, List<String> tallas,
        boolean nuevo, boolean destacado,
        @Min(0) @Max(100) int descuento,
        boolean activo) {}

    public record ContenidoUpd(@NotBlank String pagina, @NotBlank String clave, @NotNull Object valor) {}

    // ---- Usuarios (Render) ----
    public record Usuario(Long id, String nombre, String apellido, String telefono, String email, String rol, Instant ultimoAcceso) {}
    public record Registro(@NotBlank String nombre, String apellido, String telefono,
                           @Email @NotBlank String email, @NotBlank @Size(min = 6, message = "mínimo 6 caracteres") String password) {}
    public record Login(@NotBlank String email, @NotBlank String password) {}
    public record AuthRes(String token, Usuario usuario) {}
    public record UsuarioAdmin(String nombre, String apellido, String telefono, @Email @NotBlank String email,
                               String password, @Pattern(regexp = "user|admin|repartidor") String rol) {}
    public record PerfilUpd(String nombre, String apellido, String telefono, String passwordActual, String passwordNueva) {}

    // ---- Pedidos (Render) ----
    public record Cliente(@NotBlank String nombre, @NotBlank String telefono, @NotBlank String direccion,
                          String referencia, @NotBlank String departamento) {}
    public record Linea(@NotNull Long productoId, String talla, @Min(1) @Max(20) int cantidad) {}
    public record NuevoPedido(@NotEmpty List<@Valid Linea> items, @NotNull @Valid Cliente cliente,
                              @NotBlank String metodoPago, Map<String, String> datosPago) {}
    public record Item(Long productoId, String nombre, String talla, int cantidad, BigDecimal precioUnitario, String imagen) {}
    public record Pedido(Long id, String numero, Long usuarioId, Cliente cliente, String metodoPago,
                         Map<String, Object> datosPago, BigDecimal subtotal, BigDecimal envio, BigDecimal total,
                         String estado, Instant fecha, List<Item> items) {}
    public record Notificacion(Long id, String tipo, String mensaje, boolean leida, Instant fecha) {}
}
