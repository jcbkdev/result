import { expect, test, describe, expectTypeOf, vi } from 'vitest';
import { Result } from './result';

describe('Result', () => {
  describe('Result.ok', () => {
    const value = 10;
    const result = Result.ok(value);

    test('isOk', () => {
      expect(result.isOk()).toBe(true);
    });

    test('isError', () => {
      expect(result.isError()).toBe(false);
    });

    test('getValue', () => {
      expect(result.getValue()).toBe(value);
    });

    test('getError', () => {
      expect(result.getError()).toBeUndefined();
    });

    test('without a value is allowed for Result<void, unknown>', () => {
      const result: Result<void, unknown> = Result.ok();
      expect(result.isOk()).toBe(true);
      expect(result.getValue()).toBeUndefined();
    });

    test('without a value is NOT assignable to Result<number, unknown>', () => {
      // @ts-expect-error: a missing value must not satisfy Result<number>
      const result: Result<number, unknown> = Result.ok();
    });
  });

  describe('Result.error', () => {
    const error = new Error('message');
    const result = Result.error(error);

    test('isOk', () => {
      expect(result.isOk()).toBe(false);
    });

    test('isError', () => {
      expect(result.isError()).toBe(true);
    });

    test('getValue', () => {
      expect(result.getValue()).toBeUndefined();
    });

    test('getError', () => {
      expect(result.getError()).toBe(error);
    });

    test('without a value is allowed for Result<unkown, void>', () => {
      const result: Result<unknown, void> = Result.error();
      expect(result.isError()).toBe(true);
      expect(result.getError()).toBeUndefined();
    });

    test('without a value is NOT assignable to Result<unkown, string>', () => {
      // @ts-expect-error: a missing value must not satisfy Result<unkown, string>
      const result: Result<unkown, string> = Result.error();
    });
  });

  describe('Type narrowing', () => {
    const createResult = (valid: boolean): Result<number, string> => {
      return valid ? Result.ok(10) : Result.error('message');
    };

    test('isOk() narrows both branches', () => {
      for (const valid of [true, false]) {
        const result = createResult(valid);

        if (result.isOk()) {
          expectTypeOf(result.getValue()).toEqualTypeOf<number>();
          expect(result.getValue()).toBe(10);
        } else {
          expectTypeOf(result.getError()).toEqualTypeOf<string>();
          expect(result.getError()).toBe('message');
        }
      }
    });

    test('isError() narrows both branches', () => {
      for (const valid of [true, false]) {
        const result = createResult(valid);

        if (result.isError()) {
          expectTypeOf(result.getError()).toEqualTypeOf<string>();
          expect(result.getError()).toBe('message');
        } else {
          expectTypeOf(result.getValue()).toEqualTypeOf<number>();
          expect(result.getValue()).toBe(10);
        }
      }
    });
  });

  describe('match', () => {
    const createResult = (valid: boolean): Result<number, string> =>
      valid ? Result.ok(10) : Result.error('message');

    describe('on an ok result', () => {
      test('calls only the ok handler, with the value', () => {
        const ok = vi.fn((v: number) => v * 2);
        const error = vi.fn((e: string) => e);

        createResult(true).match({ ok, error });

        expect(ok).toHaveBeenCalledTimes(1);
        expect(ok).toHaveBeenCalledWith(10);
        expect(error).not.toHaveBeenCalled();
      });

      test('returns the ok handler return value', () => {
        const output = createResult(true).match({
          ok: (v) => v * 2,
          error: () => -1,
        });

        expect(output).toBe(20);
      });
    });

    describe('on an error result', () => {
      test('calls only the error handler, with the error', () => {
        const err = new Error('boom');
        const ok = vi.fn((v: number) => v);
        const error = vi.fn((e: Error) => e.message);
        const result: Result<number, Error> = Result.error(err);

        result.match({ ok, error });

        expect(error).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledWith(err);
        expect(ok).not.toHaveBeenCalled();
      });

      test('returns the error handler return value', () => {
        const output = createResult(false).match({
          ok: () => 'ok',
          error: (e) => `failed: ${e}`,
        });

        expect(output).toBe('failed: message');
      });
    });

    describe('edge cases', () => {
      test.each([0, '', false, undefined, null])(
        'routes falsy ok value %j to the ok handler',
        (value) => {
          const output = Result.ok(value).match({
            ok: () => 'ok',
            error: () => 'error',
          });

          expect(output).toBe('ok');
        },
      );

      test('passes undefined to ok for Result<void, any>', () => {
        const ok = vi.fn();
        const result: Result<void, void> = Result.ok();

        result.match({ ok, error: () => {} });

        expect(ok).toHaveBeenCalledWith(undefined);
      });

      test('passes undefined to error for Result<unknown, void>', () => {
        const error = vi.fn();
        const result: Result<any, void> = Result.error();

        result.match({ ok: () => {}, error });

        expect(error).toHaveBeenCalledWith(undefined);
      });

      test('does not swallow errors thrown by a handler', () => {
        expect(() =>
          createResult(true).match({
            ok: () => {
              throw new Error('handler failed');
            },
            error: () => 0,
          }),
        ).toThrow('handler failed');
      });
    });

    describe('types', () => {
      test('infers handler parameter types', () => {
        createResult(true).match({
          ok: (v) => {
            expectTypeOf(v).toEqualTypeOf<number>();
          },
          error: (e) => {
            expectTypeOf(e).toEqualTypeOf<string>();
          },
        });
      });

      test('returns a union when handlers return different types', () => {
        const output = createResult(true).match({
          ok: (v) => v,
          error: (e) => e,
        });

        expectTypeOf(output).toEqualTypeOf<number | string>();
      });

      test('returns a single type when handlers agree', () => {
        const output = createResult(true).match({
          ok: () => 'a',
          error: () => 'b',
        });

        expectTypeOf(output).toEqualTypeOf<string>();
      });

      test('rejects handlers missing a branch', () => {
        // @ts-expect-error: error handler is required
        createResult(true).match({ ok: (v) => v });
      });
    });
  });

  describe('Result.try', () => {
    describe('when fn succeeds', () => {
      test('returns an ok result with the value', () => {
        const result = Result.try(() => 10);

        expect(result.isOk()).toBe(true);
        expect(result.isError()).toBe(false);
        expect(result.getValue()).toBe(10);
        expect(result.getError()).toBeUndefined();
      });

      test('calls fn exactly once', () => {
        const fn = vi.fn(() => 10);

        Result.try(fn);

        expect(fn).toHaveBeenCalledTimes(1);
      });

      test('does not call onCatch', () => {
        const onCatch = vi.fn(() => 'handled');

        Result.try(() => 10, onCatch);

        expect(onCatch).not.toHaveBeenCalled();
      });

      test.each([0, '', false, undefined, null])(
        'treats falsy return value %j as ok',
        (value) => {
          const result = Result.try(() => value);

          expect(result.isOk()).toBe(true);
          expect(result.getValue()).toBe(value);
        },
      );
    });

    describe('when fn throws', () => {
      describe('without onCatch', () => {
        test('returns an error result', () => {
          const result = Result.try(() => {
            throw new Error('boom');
          });

          expect(result.isOk()).toBe(false);
          expect(result.isError()).toBe(true);
          expect(result.getValue()).toBeUndefined();
        });

        test('keeps the thrown Error as the error', () => {
          const thrown = new Error('boom');

          const result = Result.try(() => {
            throw thrown;
          });

          expect(result.getError()).toBe(thrown);
        });

        test.each([new Error('boom'), 'string', 42, 0, '', false, null])(
          'keeps the thrown value %j as the error',
          (thrown) => {
            const result = Result.try(() => {
              throw thrown;
            });

            expect(result.isError()).toBe(true);
            expect(result.getError()).toBe(thrown);
          },
        );

        test('returns an error result when throwing undefined', () => {
          const result = Result.try(() => {
            throw undefined;
          });

          expect(result.isError()).toBe(true);
          expect(result.getError()).toBeUndefined();
        });
      });

      describe('with onCatch', () => {
        test('calls onCatch exactly once with the thrown value', () => {
          const thrown = new Error('boom');
          const onCatch = vi.fn((_?: unknown) => 'handled');

          Result.try(() => {
            throw thrown;
          }, onCatch);

          expect(onCatch).toHaveBeenCalledTimes(1);
          expect(onCatch).toHaveBeenCalledWith(thrown);
        });

        test('passes non-Error thrown values untouched', () => {
          const onCatch = vi.fn((_?: unknown) => 'handled');

          Result.try(() => {
            throw 'just a string';
          }, onCatch);

          expect(onCatch).toHaveBeenCalledWith('just a string');
        });

        test('returns an error result holding the onCatch return value', () => {
          const result = Result.try(
            () => {
              throw new Error('boom');
            },
            () => 'mapped',
          );

          expect(result.isError()).toBe(true);
          expect(result.getError()).toBe('mapped');
          expect(result.getValue()).toBeUndefined();
        });

        test('does not replace the thrown value when onCatch returns undefined', () => {
          const result = Result.try(
            () => {
              throw new Error('boom');
            },
            () => undefined,
          );

          expect(result.isError()).toBe(true);
          expect(result.getError()).toBeUndefined();
        });

        test('can return a custom error class', () => {
          class DomainError extends Error {}

          const result = Result.try(
            () => {
              throw new Error('boom');
            },
            (e) => new DomainError((e as Error).message),
          );

          expect(result.getError()).toBeInstanceOf(DomainError);
          expect(result.getError()?.message).toBe('boom');
        });

        test('does not swallow errors thrown by onCatch', () => {
          expect(() =>
            Result.try(
              () => {
                throw new Error('boom');
              },
              () => {
                throw new Error('handler failed');
              },
            ),
          ).toThrow('handler failed');
        });
      });
    });

    describe('types', () => {
      test('without onCatch returns Result<T, unknown>', () => {
        const result = Result.try(() => 10);

        expectTypeOf(result).toEqualTypeOf<Result<number, unknown>>();
      });

      test('infers T from the return type of fn', () => {
        const result = Result.try(() => ({ id: '1', name: 'Ada' }));

        expectTypeOf(result).toEqualTypeOf<
          Result<{ id: string; name: string }, unknown>
        >();
      });

      test('with onCatch infers E from its return type', () => {
        const result = Result.try(
          () => 10,
          () => 'oops' as const,
        );

        expectTypeOf(result).toEqualTypeOf<Result<number, 'oops'>>();
      });

      test('accepts explicit generics', () => {
        const result = Result.try<number, string>(
          () => 10,
          () => 'oops',
        );

        expectTypeOf(result).toEqualTypeOf<Result<number, string>>();
      });

      test('an explicit E requires onCatch', () => {
        // @ts-expect-error: onCatch is required when E is given
        Result.try<number, string>(() => 10);
      });

      test('an onCatch returning the wrong type is rejected', () => {
        Result.try<number, string>(
          () => 10,
          // @ts-expect-error: onCatch must return E
          () => 42,
        );
      });

      test('narrows like any other result', () => {
        const result = Result.try(
          () => 10,
          () => 'oops',
        );

        if (result.isOk()) {
          expectTypeOf(result.getValue()).toEqualTypeOf<number>();
        } else {
          expectTypeOf(result.getError()).toEqualTypeOf<string>();
        }
      });
    });
  });
});
