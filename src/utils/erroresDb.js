// P2002 es el codigo de Prisma cuando se viola un indice unico.
export const esDuplicado = (error) => error?.code === 'P2002';

// Nombre del indice violado, tal como lo informa el adaptador de PostgreSQL.
export const indiceDuplicado = (error) =>
  error?.meta?.driverAdapterError?.cause?.constraint?.index ?? '';
