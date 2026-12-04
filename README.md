# @jcbkdev/result

A `Result` type for TypeScript. A function returns a `Result<T, E>` instead of throwing, so the possibility of failure, and the kind of failure, is part of its signature.

`T` is the type of the value and `E` is the type of the error. Both are required: use `Result<T, Error>` for a plain `Error`.

## Installation

```bash
npm install @jcbkdev/result
```

## Usage

```ts
import { Result } from '@jcbkdev/result';

function parseAge(input: string): Result<number, string> {
  const age = Number(input);

  if (!Number.isInteger(age) || age < 0) {
    return Result.error(`Invalid age: ${input}`);
  }

  return Result.ok(age);
}

const result = parseAge('42');

if (result.isError()) {
  console.error(result.getError());
} else {
  console.log(result.getValue());
}

// or

if (result.isOk()) {
  console.log(result.getValue());
} else {
  console.error(result.getError());
}

// or handle both cases in one expression

const message = result.match({
  ok: (age) => `Age is ${age}`,
  error: (error) => `Failed: ${error}`,
});
```

### Typed errors

The second type parameter describes what can go wrong, so callers can handle each case:

```ts
type ParseError =
  { kind: 'not_integer'; input: string } | { kind: 'negative'; value: number };

function parseAge(input: string): Result<number, ParseError> {
  const age = Number(input);

  if (!Number.isInteger(age)) {
    return Result.error({ kind: 'not_integer', input });
  }

  if (age < 0) {
    return Result.error({ kind: 'negative', value: age });
  }

  return Result.ok(age);
}

const result = parseAge('-5');

if (result.isError()) {
  const error = result.getError(); // ParseError

  switch (error.kind) {
    case 'not_integer':
      console.error(`Not a number: ${error.input}`);
      break;
    case 'negative':
      console.error(`Negative age: ${error.value}`);
      break;
  }
}
```

## Reference

### Creating a result

| Method                | Description                                                       |
| --------------------- | ----------------------------------------------------------------- |
| `Result.ok()`         | Creates a successful result with no value, where `T` is `void`.   |
| `Result.ok(value)`    | Creates a successful result, holding a value.                     |
| `Result.error()`      | Creates a failed result with no error value, where `E` is `void`. |
| `Result.error(error)` | Creates a failed result holding an error of type `E`.             |

### Inspecting a result

| Method                 | Returns          | Description                                                                                                         |
| ---------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| `isOk()`               | `boolean`        | `true` if the result is a success.                                                                                  |
| `isError()`            | `boolean`        | `true` if the result is a failure.                                                                                  |
| `getValue()`           | `T \| undefined` | The value of a success. `undefined` for a failure.                                                                  |
| `getError()`           | `E \| undefined` | The error of a failure. `undefined` for a success.                                                                  |
| `match({ ok, error })` | `O \| P`         | Calls `ok(value): O` for a success or `error(error): P` for a failure, and returns what the called handler returns. |

`isOk()` and `isError()` narrow the type, so inside the matching branch `getValue()` returns `T` and `getError()` returns `E`.

## Notes

### Checking the state of a result

A result can legitimately hold `undefined`, `null`, `0`, or `''` in either its success or error value. Always use `isOk()` / `isError()` to determine the state, not the value returned by `getValue()` or `getError()`:

```ts
// Correct
if (result.isOk()) {
  /* ... */
}

// Incorrect: a success holding a falsy value is treated as a failure
if (result.getValue()) {
  /* ... */
}
```

### Using match

`match` handles both outcomes in one expression. You have to provide both handlers, so you can't forget the error case, and you get a value back without writing an `if`/`else`:

```ts
const message = parseAge(input).match({
  ok: (age) => `Age is ${age}`,
  error: (error) => `Invalid input: ${error}`,
});
```

Use `isOk()` / `isError()` instead when you need to return early or run statements in a branch rather than produce a value.

### Using try/catch

A function that returns a `Result` should not throw. To use code that can throw, such as the `URL` constructor, catch the exception and return it as a failure:

```ts
function parseUrl(input: string): Result<URL, string> {
  try {
    return Result.ok(new URL(input));
  } catch (error) {
    // Any value can be thrown in JavaScript, so make sure a string is returned
    return Result.error(error instanceof Error ? error.message : String(error));
  }
}
```

### Results without a value

`Result.ok()` with no argument returns a `Result<void>`. For any other type, pass the value explicitly, even if it is `undefined`:

```ts
function deleteUser(id: string): Result<void, string> {
  db.remove(id);
  return Result.ok();
}

function findUser(id: string): Result<User | undefined, string> {
  try {
    return Result.ok(db.get(id)); // undefined if there is no such user
  } catch (error) {
    return Result.error(error instanceof Error ? error.message : String(error));
  }
}
```

### Results without an error value

When a failure carries no information beyond the fact that it failed, use `void` as the error type and call `Result.error()` with no argument:

```ts
function findUserId(name: string): Result<string, void> {
  const id = db.lookup(name);

  if (id === undefined) {
    return Result.error();
  }

  return Result.ok(id);
}
```

As with values, check the state with `isOk()` / `isError()`, since `getError()` returns `undefined` for a void error.

## Contributing

1. Fork the repository.
2. Create a branch for your change:

```bash
git switch -c feature/my-change
```

3. Install the dependencies:

```bash
npm install
```

4. Make your changes, then run the following and check for errors:

```bash
npm test
npm run typecheck
npm run build
```

5. Commit your changes:

```bash
git commit -m "Describe your change"
```

6. Push to the branch:

```bash
git push origin feature/my-change
```

7. Open a pull request.

## License

[MIT](./LICENSE)
