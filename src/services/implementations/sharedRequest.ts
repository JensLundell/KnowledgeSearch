/* Shares an in-flight fetch and cancels it only when all callers have left. */

type Load<T> = (signal: AbortSignal) => Promise<T>;
type PendingRequest<T> = {
  controller: AbortController;
  promise: Promise<T>;
  callers: number;
};

export function shareRequest<T>(load: Load<T>): Load<T> {
  let pending: PendingRequest<T> | undefined;

  function startRequest(): PendingRequest<T> {
    const controller: AbortController = new AbortController();
    const promise: Promise<T> = load(controller.signal).finally((): void => {
      if (pending?.controller === controller) pending = undefined;
    });
    return { controller, promise, callers: 0 };
  }

  return async (signal: AbortSignal): Promise<T> => {
    signal.throwIfAborted();
    pending ??= startRequest();
    const request: PendingRequest<T> = pending;
    request.callers += 1;
    try {
      return await new Promise<T>((resolve: (value: T) => void, reject: (reason: unknown) => void): void => {
        const abort: () => void = (): void => reject(signal.reason);
        signal.addEventListener("abort", abort, { once: true });
        request.promise.finally((): void => signal.removeEventListener("abort", abort)).then(resolve, reject);
      });
    } finally {
      request.callers -= 1;
      if (request.callers === 0 && pending === request) {
        pending = undefined;
        request.controller.abort();
      }
    }
  };
}
