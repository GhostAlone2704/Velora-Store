package com.velora.model;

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
        boolean activo,
        Map<String, Integer> stockTallas) {}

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
                          String referencia, @NotBlank String departamento, String documento) {}
    public record Linea(@NotNull Long productoId, String talla, @Min(1) @Max(20) int cantidad) {}
    public record NuevoPedido(@NotEmpty List<@Valid Linea> items, @NotNull @Valid Cliente cliente,
                              @NotBlank String metodoPago, Map<String, String> datosPago) {}
    public record Item(Long productoId, String nombre, String talla, int cantidad, BigDecimal precioUnitario, String imagen) {}
    public record Pedido(Long id, String numero, Long usuarioId, Cliente cliente, String metodoPago,
                         Map<String, Object> datosPago, BigDecimal subtotal, BigDecimal envio, BigDecimal total,
                         String estado, Instant fecha, List<Item> items) {}
    public record Comprobante(Long id, Long pedidoId, String numero, String tipo, String clienteNombre, String clienteDocumento,
                              BigDecimal baseImponible, BigDecimal igv, BigDecimal total, boolean anulado, Instant fecha) {}
    public record Boleta(Comprobante comprobante, Pedido pedido) {}
    public record Evento(String estado, String actor, String nota, Instant fecha) {}
    public record Notificacion(Long id, String tipo, String mensaje, boolean leida, Instant fecha) {}

    // ---- Pagos con confirmación (Render) ----
    public record Pago(Long id, Long pedidoId, String metodo, BigDecimal monto, String estado, String referencia, String motivo,
                       int intentos, int intentosMax, Instant creado, Instant expiraEn, Instant confirmadoEn) {}
    /** codigoDemo solo viaja en modo demostración (app.pago.demo=true) y mientras el pago está pendiente. */
    public record PagoVista(Pedido pedido, Pago pago, String codigoDemo) {}
    public record ConfirmarPago(@NotBlank String codigo) {}

    // ---- Devoluciones (Render) ----
    public record LineaDevolucion(@NotNull Long productoId, String talla, @Min(1) @Max(20) int cantidad) {}
    public record NuevaDevolucion(@NotBlank String motivo, @Size(max = 500) String comentario,
                                  @NotEmpty List<@Valid LineaDevolucion> items) {}
    public record ItemDevolucion(Long productoId, String nombre, String talla, int cantidad, BigDecimal precioUnitario, String imagen) {}
    public record Devolucion(Long id, String numero, Long pedidoId, String pedidoNumero, String clienteNombre, String estado,
                             String motivo, String comentario, BigDecimal reembolso, String notaCredito, String notaAdmin,
                             Instant fecha, Instant resueltaEn, Instant completadaEn, List<ItemDevolucion> items) {}
    public record ItemDevolvible(Long productoId, String nombre, String talla, String imagen, BigDecimal precioUnitario,
                                 int comprado, int devuelto, int disponible) {}
    public record Elegibilidad(boolean elegible, String razon, Instant venceEn, List<ItemDevolvible> items) {}
    public record CambioDevolucion(@NotBlank String estado, @Size(max = 300) String nota) {}
}
