/** Debounce, throttle, timeout, retry and deferred helpers. */
import { CancelError, TimeoutError, InvalidArgumentError } from './errors.js';

/** Call `fn` once, `wait` ms after the last invocation. */
export function debounce(fn, wait) {
  let timer;
  const wrapped = function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

/** Call `fn` at most once per `wait` ms: immediately, then with the latest arguments. */
export function throttle(fn, wait) {
  let timer = null, pending = null;
  const tick = () => {
    if (!pending) { timer = null; return; }
    const [self, args] = pending;
    pending = null;
    timer = setTimeout(tick, wait);
    fn.apply(self, args);
  };
  const wrapped = function (...args) {
    if (timer !== null) { pending = [this, args]; return; }
    timer = setTimeout(tick, wait);
    fn.apply(this, args);
  };
  wrapped.cancel = () => { clearTimeout(timer); timer = null; pending = null; };
  return wrapped;
}

/** A promise with its resolve and reject functions exposed. */
export function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

const cancelled = signal => new CancelError('operation cancelled', { cause: signal.reason });

/** Reject with TimeoutError or CancelError. The underlying work is not stopped. */
export function withTimeout(promise, ms, { signal, message = `timed out after ${ms} ms` } = {}) {
  return new Promise((resolve, reject) => {
    const onAbort = () => finish(reject, cancelled(signal));
    const timer = setTimeout(() => finish(reject, new TimeoutError(message)), ms);
    const finish = (settle, value) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      settle(value);
    };
    if (signal?.aborted) return onAbort();
    signal?.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(promise).then(v => finish(resolve, v), e => finish(reject, e));
  });
}

/** Run `task(attempt)` up to `attempts` times with exponential back-off. */
export async function retry(task, { attempts = 3, delay = 100, factor = 2, shouldRetry = () => true, signal } = {}) {
  if (!Number.isInteger(attempts) || attempts < 1) throw new InvalidArgumentError('attempts must be a positive integer');
  for (let attempt = 1; ; attempt++) {
    if (signal?.aborted) throw cancelled(signal);
    try {
      return await task(attempt);
    } catch (error) {
      if (attempt >= attempts || !shouldRetry(error, attempt)) throw error;
      const pause = deferred();
      const timer = setTimeout(pause.resolve, delay * factor ** (attempt - 1));
      const onAbort = () => { clearTimeout(timer); pause.reject(cancelled(signal)); };
      signal?.addEventListener('abort', onAbort, { once: true });
      try { await pause.promise; } finally { signal?.removeEventListener('abort', onAbort); }
    }
  }
}
