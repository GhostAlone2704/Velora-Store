package com.diamond.config;

import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;

/**
 * Dos bases de datos independientes:
 *   catalogo → Supabase  (productos, contenido, configuración de tienda)
 *   core     → Render    (usuarios, pedidos, favoritos, notificaciones, costos de envío)
 * Cada una con su pool, su JdbcClient, su gestor de transacciones y sus migraciones Flyway.
 */
@Configuration
public class Databases {

    // ---------- Propiedades ----------
    @Bean @ConfigurationProperties("app.datasource.catalogo")
    DataSourceProperties catalogoProps() { return new DataSourceProperties(); }

    @Bean @ConfigurationProperties("app.datasource.core")
    DataSourceProperties coreProps() { return new DataSourceProperties(); }

    // ---------- DataSources ----------
    @Bean("catalogoDs")
    DataSource catalogoDs(@Qualifier("catalogoProps") DataSourceProperties p, @Value("${app.pool-size}") int size) {
        return pool(p, size, "catalogo-supabase");
    }

    @Bean("coreDs") @Primary
    DataSource coreDs(@Qualifier("coreProps") DataSourceProperties p, @Value("${app.pool-size}") int size) {
        return pool(p, size, "core-render");
    }

    private static HikariDataSource pool(DataSourceProperties p, int size, String name) {
        HikariDataSource ds = p.initializeDataSourceBuilder().type(HikariDataSource.class).build();
        ds.setMaximumPoolSize(size);   // los planes gratuitos limitan las conexiones simultáneas
        ds.setMinimumIdle(1);
        ds.setPoolName(name);
        return ds;
    }

    // ---------- JdbcClient ----------
    @Bean("catalogo")
    JdbcClient catalogo(@Qualifier("catalogoDs") DataSource ds) { return JdbcClient.create(ds); }

    @Bean("core") @Primary
    JdbcClient core(@Qualifier("coreDs") DataSource ds) { return JdbcClient.create(ds); }

    // ---------- Transacciones (una por base; no existen transacciones entre ambas) ----------
    @Bean("catalogoTx")
    PlatformTransactionManager catalogoTx(@Qualifier("catalogoDs") DataSource ds) { return new DataSourceTransactionManager(ds); }

    @Bean("coreTx") @Primary
    PlatformTransactionManager coreTx(@Qualifier("coreDs") DataSource ds) { return new DataSourceTransactionManager(ds); }

    // ---------- Migraciones ----------
    @Bean(initMethod = "migrate")
    Flyway flywayCatalogo(@Qualifier("catalogoDs") DataSource ds) {
        return migraciones(ds, "classpath:db/catalogo");
    }

    @Bean(initMethod = "migrate")
    Flyway flywayCore(@Qualifier("coreDs") DataSource ds) {
        return migraciones(ds, "classpath:db/core");
    }

    private static Flyway migraciones(DataSource ds, String ubicacion) {
        return Flyway.configure().dataSource(ds).locations(ubicacion)
                .baselineOnMigrate(true).baselineVersion("0").load();
    }
}
