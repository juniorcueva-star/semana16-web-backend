// P2002 es el codigo de Prisma cuando se viola un indice unico.
export const esDuplicado = (error) => error?.code === 'P2002';
