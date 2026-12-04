interface Ok<T, E> extends ResultImpl<T, E> {
  getValue(): T;
  getError(): undefined;
}

interface Err<T, E> extends ResultImpl<T, E> {
  getValue(): undefined;
  getError(): E;
}

export type Result<T, E> = Ok<T, E> | Err<T, E>;

class ResultImpl<T, E> {
  private readonly ok: boolean;
  private readonly value?: T | undefined;
  private readonly error?: E | undefined;

  private constructor(ok: boolean, value?: T, error?: E) {
    this.ok = ok;
    this.value = value;
    this.error = error;
  }

  static ok<E>(): Result<void, E>;
  static ok<T, E>(value: T): Result<T, E>;
  static ok<T, E>(value?: T): Result<T, E> {
    return new ResultImpl<T, E>(true, value) as Result<T, E>;
  }

  static error<T>(): Result<T, void>;
  static error<T, E>(error: E): Result<T, E>;
  static error<T, E>(error?: E): Result<T, E> {
    return new ResultImpl<T, E>(false, undefined, error) as Result<T, E>;
  }

  isOk(): this is Ok<T, E> {
    return this.ok;
  }

  isError(): this is Err<T, E> {
    return !this.ok;
  }

  getValue(): T | undefined {
    return this.value;
  }

  getError(): E | undefined {
    return this.error;
  }

  match<O, P = O>({
    ok,
    error,
  }: {
    ok: (value: T) => O;
    error: (value: E) => P;
  }): O | P {
    if (this.isOk()) {
      return ok(this.getValue() as T);
    } else {
      return error(this.getError() as E);
    }
  }

  static try<T>(fn: () => T): Result<T, unknown>;
  static try<T, E>(fn: () => T, onCatch: (error?: unknown) => E): Result<T, E>;
  static try<T, E>(
    fn: () => T,
    onCatch?: (error?: unknown) => E,
  ): Result<T, E | unknown> {
    try {
      return Result.ok(fn());
    } catch (e) {
      if (onCatch === undefined) return Result.error(e);
      return Result.error(onCatch(e));
    }
  }
}

export const Result = ResultImpl;
