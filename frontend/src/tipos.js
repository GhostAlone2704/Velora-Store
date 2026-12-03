/** Lista fija de tipos de prenda (debe coincidir con el CHECK de la BD y el @Pattern de Dtos.Producto). */
export const TIPOS = [
  ['camisa', 'Camisas'], ['camiseta', 'Camisetas'], ['vestido', 'Vestidos'], ['pantalon', 'Pantalones'],
  ['chaqueta', 'Chaquetas'], ['conjunto', 'Conjuntos y trajes'], ['anillo', 'Anillos'], ['joya', 'Joyas'], ['accesorio', 'Accesorios'],
];
export const etiquetaTipo = (t) => (TIPOS.find(([v]) => v === t) || [, t || ''])[1];
