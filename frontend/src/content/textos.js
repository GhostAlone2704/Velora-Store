// ---------------------------------------------------------------------------
// Textos editables del catálogo. `def` es el texto original; si el administrador lo cambia,
// el valor guardado en la base de datos (página "tienda") lo reemplaza. `et` es el nombre que se
// muestra en la barra del editor. Los textos con {llaves} son plantillas: se rellenan con datos reales.
// ---------------------------------------------------------------------------
export const TEXTOS = {
  'hero.titulo': { def: 'Nuestra Colección', et: 'Portada · título' },
  'hero.subtitulo': { def: 'Diseño, estilo y elegancia en cada detalle.', et: 'Portada · subtítulo' },
  'hero.enlace': { def: 'Explorar colección', et: 'Portada · enlace' },

  'filtros.titulo': { def: 'Filtrar por', et: 'Filtros · encabezado' },
  'filtros.limpiar': { def: 'Limpiar', et: 'Filtros · botón limpiar' },
  'filtros.tipo': { def: 'Tipo de prenda', et: 'Filtros · grupo Tipo de prenda' },
  'filtros.categoria': { def: 'Género', et: 'Filtros · grupo Género' },
  'filtros.talla': { def: 'Talla', et: 'Filtros · grupo Talla' },
  'filtros.color': { def: 'Color', et: 'Filtros · grupo Color' },
  'filtros.precio': { def: 'Precio', et: 'Filtros · grupo Precio' },
  'filtros.aplicar': { def: 'Aplicar filtros', et: 'Filtros · botón aplicar' },
  'filtros.boton': { def: 'Filtros', et: 'Filtros · botón en celular' },

  'barra.mostrando': { def: 'Mostrando {desde}–{hasta} de {total} productos', et: 'Barra · contador (usa {desde}, {hasta} y {total})' },
  'barra.sin': { def: 'Sin productos', et: 'Barra · sin resultados' },
  'orden.prefijo': { def: 'Ordenar por:', et: 'Orden · prefijo' },
  'orden.recientes': { def: 'Más recientes', et: 'Orden · más recientes' },
  'orden.precioAsc': { def: 'Precio: menor a mayor', et: 'Orden · precio ascendente' },
  'orden.precioDesc': { def: 'Precio: mayor a menor', et: 'Orden · precio descendente' },
  'orden.nombre': { def: 'Nombre (A-Z)', et: 'Orden · nombre' },

  'vacio.titulo': { def: 'No encontramos productos', et: 'Sin resultados · título' },
  'vacio.texto': { def: 'Prueba con otros filtros.', et: 'Sin resultados · mensaje' },
  'vacio.limpiar': { def: 'Limpiar filtros', et: 'Sin resultados · botón' },

  'beneficios.1.titulo': { def: 'Envíos a todo el país', et: 'Beneficio 1 · título' },
  'beneficios.1.texto': { def: 'Rápidos y seguros', et: 'Beneficio 1 · texto' },
  'beneficios.2.titulo': { def: 'Compra protegida', et: 'Beneficio 2 · título' },
  'beneficios.2.texto': { def: 'Tus datos, primero', et: 'Beneficio 2 · texto' },
  'beneficios.3.titulo': { def: 'Atención personalizada', et: 'Beneficio 3 · título' },
  'beneficios.3.texto': { def: 'Estamos para ti', et: 'Beneficio 3 · texto' },
};
