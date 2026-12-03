// Nombre de color (campo "Color principal" del producto) → tono para el círculo de muestra.
const MAPA = {
  negro: '#141210', blanco: '#f4efe6', beige: '#d8c3a1', arena: '#d8c3a1', crema: '#efe3cf', azul: '#243a5e', marino: '#1b2a49',
  gris: '#8b8b8b', dorado: '#c9a24b', marron: '#6b4a32', cafe: '#6b4a32', chocolate: '#4b3425', camel: '#b88a5a',
  burdeos: '#6e1423', vino: '#6e1423', rojo: '#9b1c2c', verde: '#3f5a46', oliva: '#6b6b3a', rosa: '#e0b4ad', plateado: '#b9bcc0',
};
export const claveColor = (n) => (n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const colorHex = (n) => MAPA[claveColor(n)] || '#9a8f80';
