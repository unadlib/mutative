# Immer array methods and patch correctness

The pinned **Immer 11.2.26** passes the array regression suite with `enableArrayMethods()` both off and on. The tests use the installed npm package. The vendored fixtures in `test/immer` are separate.

## Reproduce

```sh
pnpm install --frozen-lockfile
pnpm test test/immer-array-methods.test.ts test/immer-non-support.test.ts
pnpm test test/immer-array-methods.test.ts test/array-methods-sequences.test.ts -t 'all 4913'
```

## Coverage

- Each plugin configuration runs in a freshly loaded Immer module because plugin registration is global. The suite checks root arrays and 23 nested-array recipes. Each nested recipe runs with auto-freeze on and off, starting with both frozen and unfrozen inputs.
- The tests clone the input before production and run the recipe on an independent copy for the expected result. They verify input preservation, ordinary production, serialization, and forward and inverse replay using both Immer and an independent JSON Patch consumer. Mutative runs the same recipes against the same native reference.
- A separate test composes 17 operations three times against a three-item array with auto-freeze off. All 4,913 sequences pass for each plugin setting. This covers the specified operations and starting state only.

The [Mutative sequence suite](./array-methods-sequences.test.ts) uses the same 17 operations. It runs each triple on both the native and proxy paths, with auto-freeze on and off, from frozen and unfrozen inputs. It compares the result with and without patch generation against plain JavaScript and checks forward and inverse replay. See the [correctness guide](../website/content/docs/getting-started/correctness.mdx) for a small example and the scope of these checks.

## Changes since 11.2.14

The [previous audit](https://github.com/unadlib/mutative/blob/ef1a9e3436f467ff5983113bb44061165300d864/test/immer-array-methods.md) found six failing recipes with the plugin enabled. All six now run as ordinary positive checks.

- Editing and reinserting an object removed with `shift`, `pop`, or `splice` preserves the original base, including when frozen. In the [11.2.26 plugin](https://github.com/immerjs/immer/blob/v11.2.26/src/plugins/arrayMethods.ts), `shift` and `pop` read the removed element through the proxy first, and `splice` uses the proxy throughout.
- Inserting a wrapper with a moved draft via `push`, `unshift`, or `splice` and then reversing the array produces serializable state and replayable patches.

The plugin still passes base values to callbacks of optimized methods. The benchmarks use read-only predicates and comparators. These tests do not establish that mutating a callback argument is safe.

The [other compatibility tests](./immer-non-support.test.ts) also cover finalized drafts nested in an assigned array, Set intersection, and replay of a child update beside a new Set. Those cases pass in 11.2.26. The object-keyed Map patch case still throws during Immer replay in both directions.
