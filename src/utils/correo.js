// Correo institucional: primer nombre . primer apellido @tecsup.edu.pe, en minúsculas.
// Ejemplo: "Juan Leonor" + "Pérez Sigueñas" -> juan.perez@tecsup.edu.pe
export const DOMINIO = 'tecsup.edu.pe';

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'san', 'santa']);

const palabrasDe = (texto) =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // quita tildes y la virgulilla de la ñ
    .toLowerCase()
    .split(/\s+/)
    .map((palabra) => palabra.replace(/[^a-z]/g, ''))
    .filter(Boolean);

// Toma la primera palabra; en apellidos como "De la Cruz" junta las partículas.
function primero(texto) {
  const palabras = palabrasDe(texto);
  const corte = palabras.findIndex((p) => !PARTICULAS.has(p));
  return palabras.slice(0, corte === -1 ? palabras.length : corte + 1).join('');
}

export const correoInstitucional = (nombres, apellidos) =>
  `${primero(nombres)}.${primero(apellidos)}@${DOMINIO}`;
