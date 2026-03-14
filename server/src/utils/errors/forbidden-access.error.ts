import { CustomError } from './custom.error';
export class ForbiddenAccessError extends CustomError {
  statusCode = 403;

  constructor(message = 'Forbidden') {
    super(message);

    Object.setPrototypeOf(this, ForbiddenAccessError.prototype);
  }

  serializeErrors() {
    return { message: this.message };
  }
}
