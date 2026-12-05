// Error controlado: su mensaje si se puede mostrar al cliente.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}
