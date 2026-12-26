/** A small error hierarchy with stable `code` strings and standard `cause` chaining. */
export class PymathError extends Error {
  static code = 'ERR_PYMATH';
  constructor(message, options = {}) {
    super(message, options);
    this.name = new.target.name;
    this.code = new.target.code;
  }
  toJSON() {
    const { name, code, message } = this;
    return { name, code, message };
  }
}
const define = (name, code) => {
  const C = { [name]: class extends PymathError {} }[name];
  C.code = code;
  return C;
};
export const InvalidArgumentError = define('InvalidArgumentError', 'ERR_INVALID_ARGUMENT');
export const OutOfBoundsError = define('OutOfBoundsError', 'ERR_OUT_OF_BOUNDS');
export const NotFoundError = define('NotFoundError', 'ERR_NOT_FOUND');
export const NotImplementedError = define('NotImplementedError', 'ERR_NOT_IMPLEMENTED');
export const ParseError = define('ParseError', 'ERR_PARSE');
export const TimeoutError = define('TimeoutError', 'ERR_TIMEOUT');
export const CancelError = define('CancelError', 'ERR_CANCELLED');

export class RequestError extends PymathError {
  static code = 'ERR_REQUEST';
  constructor(message, { status, url, ...options } = {}) {
    super(message, options);
    this.status = status;
    this.url = url;
  }
}

export const isPymathError = value => value instanceof PymathError;

/** Throw a typed error unless the condition holds. */
export function ensure(condition, message, ErrorClass = InvalidArgumentError) {
  if (!condition) throw new ErrorClass(message);
}
