package com.diamond.service;

import com.diamond.model.Dtos.Producto;
import com.diamond.repo.CatalogoRepo;
import com.diamond.repo.CoreRepo;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * Datos del dashboard. Combina las DOS bases: pedidos y usuarios (Render) con productos (Supabase).
 * Como no existe un JOIN entre bases distintas, la unión se hace aquí, en la aplicación.
 */
@Service
public class PanelService {

    private final CatalogoRepo catalogo;
    private final CoreRepo core;

    public PanelService(CatalogoRepo catalogo, CoreRepo core) {
        this.catalogo = catalogo;
        this.core = core;
    }

    private static BigDecimal num(Object o) { return o == null ? BigDecimal.ZERO : new BigDecimal(o.toString()); }

    /** Variación porcentual con un decimal; null si no hay base con la que comparar. */
    private static BigDecimal variacion(BigDecimal actual, BigDecimal previo) {
        if (previo.signum() == 0) return null;
        return actual.subtract(previo).multiply(BigDecimal.valueOf(100)).divide(previo, 1, RoundingMode.HALF_UP);
    }

    private static Map<String, Object> kpi(BigDecimal valor, BigDecimal variacion, List<? extends Number> serie) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("valor", valor);
        m.put("variacion", variacion);
        m.put("serie", serie);
        return m;
    }

    /** Suma acumulada partiendo de `base` (para mostrar el crecimiento de usuarios o productos). */
    private static List<Long> acumulado(long base, List<Map<String, Object>> tramos, String clave) {
        List<Long> out = new ArrayList<>();
        long total = base;
        for (Map<String, Object> t : tramos) { total += ((Number) t.get(clave)).longValue(); out.add(total); }
        return out;
    }

    public Map<String, Object> panel(int dias, int serieDias) {
        dias = Math.max(7, Math.min(365, dias));
        serieDias = Math.max(7, Math.min(180, serieDias));

        var tot = core.totalesPeriodo(dias);
        List<Map<String, Object>> pedTramos = core.pedidosPorTramo(dias);
        var us = core.totalesUsuarios(dias);
        var pr = catalogo.totalesProductos(dias);

        BigDecimal ingAct = num(tot.get("ing_act")), pedAct = num(tot.get("ped_act"));
        long usTotal = ((Number) us.get("total")).longValue(), usInicio = ((Number) us.get("al_inicio")).longValue();
        long prTotal = ((Number) pr.get("total")).longValue(), prInicio = ((Number) pr.get("al_inicio")).longValue();

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("ingresos", kpi(ingAct, variacion(ingAct, num(tot.get("ing_prev"))),
            pedTramos.stream().map(t -> num(t.get("ingresos"))).collect(Collectors.toList())));
        kpis.put("pedidos", kpi(pedAct, variacion(pedAct, num(tot.get("ped_prev"))),
            pedTramos.stream().map(t -> ((Number) t.get("pedidos")).longValue()).collect(Collectors.toList())));
        kpis.put("usuarios", kpi(BigDecimal.valueOf(usTotal), variacion(BigDecimal.valueOf(usTotal), BigDecimal.valueOf(usInicio)),
            acumulado(usInicio, core.usuariosPorTramo(dias), "nuevos")));
        kpis.put("productos", kpi(BigDecimal.valueOf(prTotal), variacion(BigDecimal.valueOf(prTotal), BigDecimal.valueOf(prInicio)),
            acumulado(prInicio, catalogo.productosPorTramo(dias), "nuevos")));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("dias", dias);
        out.put("kpis", kpis);
        out.put("ventas", core.ventasDiarias(serieDias));
        out.put("recientes", core.pedidosRecientes(4));
        out.put("masVendidos", masVendidos(dias));
        out.put("noLeidas", core.noLeidas());
        return out;
    }

    /** Los más vendidos del período (pedidos en Render) con su precio e imagen actuales (catálogo en Supabase). */
    private List<Map<String, Object>> masVendidos(int dias) {
        List<Map<String, Object>> filas = core.masVendidos(dias, 5);
        Map<Long, Producto> actuales = catalogo.buscarVarios(filas.stream().map(f -> ((Number) f.get("id")).longValue()).collect(Collectors.toSet()))
            .stream().collect(Collectors.toMap(Producto::id, p -> p));
        List<Map<String, Object>> out = new ArrayList<>();
        Set<Long> usados = new HashSet<>();
        for (Map<String, Object> f : filas) {
            long id = ((Number) f.get("id")).longValue();
            Producto p = actuales.get(id);
            if (p == null) continue;                              // el producto ya no existe en el catálogo
            usados.add(id);
            out.add(fila(p, ((Number) f.get("vendidos")).longValue()));
        }
        if (out.size() < 5) {                                     // tienda con pocas ventas: se completa con destacados (0 vendidos)
            for (Producto p : catalogo.destacadosRecientes(10)) {
                if (out.size() >= 5) break;
                if (usados.add(p.id())) out.add(fila(p, 0));
            }
        }
        return out;
    }

    private static Map<String, Object> fila(Producto p, long vendidos) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.id());
        m.put("nombre", p.nombre());
        m.put("precio", p.precio());
        m.put("descuento", p.descuento());
        m.put("imagen", p.imagen());
        m.put("vendidos", vendidos);
        return m;
    }
}
