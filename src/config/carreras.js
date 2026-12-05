// Carreras y cuántos ciclos tiene cada una. Es el único lugar donde se definen.
const conCiclos = (ciclos, nombres) => nombres.map((nombre) => ({ nombre, ciclos }));

export const CARRERAS = Object.freeze([
  // 3 años
  ...conCiclos(6, [
    'Administración de Redes y Comunicaciones con mención en Virtualización y Seguridad Informática',
    'Aviónica y Mecánica Aeronáutica',
    'Big Data y Ciencia de Datos',
    'Ciberseguridad y Auditoría Informática',
    'Diseño Industrial',
    'Diseño y Desarrollo de Simuladores y Videojuegos',
    'Diseño y Desarrollo de Software',
    'Electricidad Industrial con mención en Sistemas Eléctricos de Potencia',
    'Electrónica y Automatización Industrial',
    'Gestión de Seguridad y Salud en el Trabajo',
    'Gestión y Mantenimiento de Maquinaria Industrial',
    'Gestión y Mantenimiento de Maquinaria Pesada',
    'Mantenimiento y Gestión de Plantas Industriales',
    'Marketing Digital Analítico',
    'Mecatrónica Industrial',
    'Mecatrónica y Gestión Automotriz',
    'Operaciones Mineras',
    'Procesos Químicos y Metalúrgicos',
    'Producción y Gestión Industrial',
  ]),
  // 2 años
  ...conCiclos(4, [
    'Instrumentación Industrial',
    'Logística Digital Integrada',
    'Mecánica Industrial',
    'Mantenimiento de Equipo Pesado',
    'Modelado y Animación Digital',
    'Prevención de la Seguridad y Salud en el Trabajo',
  ]),
]);

export const ciclosDe = (carrera) => CARRERAS.find((c) => c.nombre === carrera)?.ciclos ?? 0;
