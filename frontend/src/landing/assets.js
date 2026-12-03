// ---------------------------------------------------------------------------
// Marca e imágenes de la landing. Para cambiar el nombre de la marca basta editar BRAND.
// ---------------------------------------------------------------------------
export const BRAND = { nombre: 'VELORA', sub: 'FASHION STORE' };

const DIR = '/Imagenes/landing/';
const SHOP = '/Imagenes/shop/';

/**
 * Cada imagen tiene [archivo de tu diseño, imagen de reemplazo].
 * Copia tus fotos en  frontend/public/Imagenes/landing/  con estos nombres y se usarán solas.
 * Mientras un archivo no exista se muestra la imagen de reemplazo (ver LEEME.txt de esa carpeta).
 */
export const ASSETS = {
  intro1:      [DIR + 'intro-1.jpg',      DIR + '_temp-intro-1.jpg'],  // fondo de "¿Buscas algo diferente?" (temporal: recorte de la foto 1)
  intro2:      [DIR + 'intro-2.jpg',      '/Imagenes/login-bg.jpg'],   // mujer de vestido negro junto al muro
  intro3:      [DIR + 'intro-3.jpg',      '/Imagenes/mujerhero.jpg'],  // mujer sentada en las gradas
  intro4:      [DIR + 'intro-4.jpg',      '/Imagenes/hero.webp'],      // hombre en los arcos
  intro5:      [DIR + 'intro-5.jpg',      '/Imagenes/hombrehero.jpg'], // los tres modelos
  hero:        [DIR + 'hero.jpg',         '/Imagenes/hero.webp'],      // pareja (STYLE BEYOND TIME)
  women:       [DIR + 'women.jpg',        DIR + 'intro-3.jpg'],
  men:         [DIR + 'men.jpg',          DIR + 'intro-4.jpg'],
  accessories: [DIR + 'accessories.jpg',  '/Imagenes/about1.jpg'],
  lookbook:    [DIR + 'lookbook.jpg',     DIR + 'intro-5.jpg'],
  about:       [DIR + 'about.jpg',        '/Imagenes/about2.webp'],    // sastre con maniquí
  shop1:       [SHOP + 'shop-hero-1.jpg', DIR + 'intro-4.jpg'],   // slider del catálogo (1/3)
  shop2:       [SHOP + 'shop-hero-2.jpg', DIR + 'hero.jpg'],      // (2/3)
  shop3:       [SHOP + 'shop-hero-3.jpg', DIR + 'intro-3.jpg'],   // (3/3)
  look1:       [DIR + 'lookbook-1.jpg',   DIR + 'intro-2.jpg'],
  look2:       [DIR + 'lookbook-2.jpg',   DIR + 'intro-3.jpg'],
  look3:       [DIR + 'lookbook-3.jpg',   DIR + 'intro-4.jpg'],
  look4:       [DIR + 'lookbook-4.jpg',   DIR + 'intro-5.jpg'],
  look5:       [DIR + 'lookbook-5.jpg',   DIR + 'hero.jpg'],
  look6:       [DIR + 'lookbook-6.jpg',   '/Imagenes/about2.webp'],
};

/** Fotos del modal Lookbook, su pie de foto y `foco` (zona de la foto que no debe recortarse). Edítalos a tu gusto. */
export const LOOKS = [
  { img: 'look1', titulo: 'Look 01', detalle: 'Elegancia nocturna', foco: '48% 50%' },
  { img: 'look2', titulo: 'Look 02', detalle: 'Tonos arena', foco: '30% 40%' },
  { img: 'look3', titulo: 'Look 03', detalle: 'Lino y mar', foco: '68% 30%' },
  { img: 'look4', titulo: 'Look 04', detalle: 'Sastrería oscura', foco: '50% 30%' },
  { img: 'look5', titulo: 'Look 05', detalle: 'Ciudad en blanco y negro', foco: '75% 35%' },
  { img: 'look6', titulo: 'Look 06', detalle: 'Abrigo y contraste' },
];
