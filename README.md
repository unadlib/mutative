# Mutative

<a href="https://mutative.js.org/" target="_blank"><img src="https://raw.githubusercontent.com/unadlib/mutative/main/website/static/img/ mutative.png" height="120" alt="Mutative Logo" style="max-width: 100%;height: 128px;"/></a>

![Node CI](https://github.com/unadlib/mutative/workflows/Node%20CI/badge.svg)
[![Coverage Status](https://coveralls.io/repos/github/unadlib/mutative/badge.svg?branch=main)](https://coveralls.io/github/unadlib/mutative?branch=main)
[![npm](https://img.shields.io/npm/v/mutative.svg)](https://www.npmjs.com/package/mutative)
[![NPM Downloads](https://img.shields.io/npm/dm/mutative)](https://npmtrends.com/mutative)
![license](https://img.shields.io/npm/l/mutative)

**Correctness first. Fast by default.**

Mutative is a JavaScript library for immutable updates. Write ordinary JavaScript against a draft. Mutative tracks the changes and shares unchanged objects with the previous state.

[Install](#installation) · [Documentation](https://mutative.js.org/docs/intro) · [Correctness](https://mutative.js.org/docs/getting-started/correctness) · [Benchmarks](#performance) · [Migrating from Immer](#migration-from-immer-to-mutative)

```ts
import { create } from "mutative";

const tasks = [
  { id: "A", done: false },
  { id: "B", done: false },
];

const next = create(tasks, (draft) => {
  const task = draft.shift()!;
  task.done = true;
  draft.push(task);
});

expect(tasks[0].done).toBe(false); // The original task is still open.
expect(next[1].done).toBe(true);   // The edited task moved to the end.
expect(next[0]).toBe(tasks[1]);    // The untouched task keeps its reference.
```

**Upgrading from 2.0.2?** Read the [2.1.0 release notes](#mutative-210-release-notes). For 1.x, see the [2.0 announcement](https://mutative.js.org/blog/releases/2.0) and the [migration guide from v1 to v2](https://mutative.js.org/docs/advanced-guides/migration-v2).

## Motivation

Immer popularized the idea of writing immutable updates by changing a draft. Mutative follows a simple rule when optimizing that model. **Never trade correctness for performance.** In the example above, Mutative can move elements directly on a copy of the array, but `shift()` still returns a draft of task A. If it returned the original object, the next line would silently change the previous state.

Common array operations use native methods automatically. A callback such as the predicate in `find()` runs through the proxy so it can read and edit drafted items. There is no performance plugin to enable. You can choose [freezing](https://mutative.js.org/docs/advanced-guides/auto-freeze), [strict mode](https://mutative.js.org/docs/advanced-guides/strict-mode), [patches](https://mutative.js.org/docs/advanced-guides/patches) and [custom drafting rules](https://mutative.js.org/docs/advanced-guides/mark) per call.

## Correctness

The [array tests](./test/array-methods-sequences.test.ts) compare the optimized and proxy paths with plain JavaScript on an independent copy. Starting with three items, they cover all **4,913** three-step sequences drawn from 17 operations. They check that the input data stays intact, enabling patches preserves the result, and forward and inverse patches replay correctly for those sequences.

See [Correctness](https://mutative.js.org/docs/getting-started/correctness) for a runnable example, [regression cases](./test/immer-array-methods.md) and the limits of these checks. For example, [newly assigned objects and non-draftable values](https://mutative.js.org/docs/getting-started/concepts#drafts) can still share references with your code. Auto-freeze is optional and off by default.

## Performance

Across [all 103 workloads](./perf-testing/reports/SUMMARY.md#full-benchmark-results), the geometric mean of Immer time divided by Mutative time was **3.48x** with each library's defaults and **2.94x** with matched settings. The comparison uses production builds of Mutative 2.1.0 at [`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1) and Immer 11.2.26 with its optional `enableArrayMethods()` plugin off.

| Workloads and settings                       | Faster / within 5% / slower | Geometric mean | Median |
| -------------------------------------------- | --------------------------: | -------------: | -----: |
| All 103, each library's defaults             |        131 / 18 / 16 of 165 |          3.48x |  1.66x |
| All 103, matched auto-freeze and patches     |       450 / 109 / 89 of 648 |          2.94x |  1.35x |
| 83 selected, each library's defaults         |         114 / 10 / 9 of 133 |          4.78x |  1.76x |
| 83 selected, matched auto-freeze and patches |        386 / 77 / 57 of 520 |           3.3x |  1.52x |

Each case combines a workload, input size and settings for which both libraries produced comparable results. By default, only Immer auto-freezes and both leave patches off. Matched cases use the same auto-freeze and patch settings. Freeze-on runs use pre-frozen inputs and prepared payloads. The [83 selected workloads](./perf-testing/reports/SUMMARY.md#selected-workloads) omit sorting, recipes using `find` or `findIndex`, and whole-state replacements.

Large array moves raise the geometric mean. Removing the first of 10,000 rows with freezing and patches off took 7.33 µs in Mutative, 6,629 µs in Immer and 1.47 µs with a hand-written reducer. Across the 44 matched read cases, 27 were within 5% and Immer was faster in 17.

At 10,000 rows, Immer returned a pre-frozen replacement in 0.35 µs under its defaults. Mutative searched an unfrozen replacement for drafts in 1.55 ms. For values known to contain no drafts, [`rawReturn()`](#rawreturn) skipped that search and took 0.19 µs.

With Immer's optional `enableArrayMethods()` plugin, Immer was faster in 141 of 328 cases. The geometric mean of the Immer/Mutative time ratios was 1.46x. Sorting 100 nested rows with auto-freeze and patches off took 6.43 µs in Immer and 95.0 µs in Mutative.

The [2.0.2 upgrade comparison](./perf-testing/reports/SUMMARY.md#upgrading-from-202) covers bundle growth and the cost of the first edit to frozen data. The [full results](./perf-testing/reports/SUMMARY.md#full-benchmark-results) cover all 103 workloads. They include separate measurements for [searching](./perf-testing/reports/SUMMARY.md#searches-of-changed-arrays), [replacing the state](./perf-testing/reports/SUMMARY.md#replacement-returns-with-rawreturn-and-default-freeze-settings), and [Immer with its array-method plugin](./perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods).

<details>
<summary><strong>Selected results</strong></summary>

The [benchmark suite](./perf-testing/README.md) checks each result against a hand-written reducer. Times below are microseconds per workload, using the median of three independent-process runs on an Apple M1 Max with Node.js 24.16.0. Patches are off. Mutative, the first Immer column, and the hand-written reducers run without auto-freeze. The second Immer column uses its default auto-freeze.

| Workload                           |   Rows | Mutative |  Immer | Immer, auto-freeze | Hand-written |
| ---------------------------------- | -----: | -------: | -----: | -----------------: | -----------: |
| Update one field of a small object |      — |     0.47 |   0.56 |               0.82 |         0.02 |
| 200 RTK Query-style updates        |      — |      997 |  1,045 |              1,274 |          362 |
| Read every row by index            | 10,000 |    4,940 |  5,055 |              5,166 |         50.4 |
| Remove the first row               | 10,000 |     7.33 |  6,629 |              6,886 |         1.47 |
| Update every row                   | 10,000 |    6,767 |  7,939 |             10,995 |          207 |
| Update one of 10,000 records       | 10,000 |    1,191 |  2,182 |              2,314 |        2,178 |
| Insert into a 1,000-property object |      — |     52.0 |    156 |                160 |          131 |
| Update a Map value                 | 10,000 |      542 |    542 |                548 |          540 |
| Add a number to a Set              | 10,000 |     35.5 |    928 |                993 |         68.2 |
| Update a class instance            | 10,000 |     3.02 |   2.87 |               3.42 |         1.50 |
| Update a value ten levels deep     |      — |     2.65 |   4.00 |               5.35 |         0.76 |
| Apply patches to 10% of rows       | 10,000 |      757 |    991 |              1,249 |            — |
| Assign a prepared array            | 10,000 |     0.31 |   0.35 |               0.55 |         0.02 |
| Build and assign a fresh array     | 10,000 |      220 |    219 |              2,278 |          189 |
| Return `draft.filter()`            | 10,000 |    2,898 |  2,392 |              2,544 |         79.9 |

A hand-written reducer was faster in 136 of 160 comparable cases. Repeatedly spreading a growing object can also be expensive. Mutative copies each changed draft at most once per update. See [The reduce spread anti-pattern](https://www.richsnapp.com/article/2019/06-09-reduce-spread-anti-pattern) and [How slow is the Spread operator in JavaScript?](https://jonlinnell.co.uk/articles/spread-operator-performance).

Run `pnpm benchmark:immer --isolate --patches both` for the 100-row matrix. See [Reproduce](./perf-testing/reports/SUMMARY.md#reproduce) for the larger sizes, plugin and memory runs.

</details>

<details>
<summary><strong>Large arrays</strong></summary>

Across the selected workloads at 1,000 and 10,000 rows, Mutative was faster in 151 of 200 cases, within 5% in 30 and slower in 19. The geometric mean of Immer time divided by Mutative time was 4.45x.

| Auto-freeze | Patches | Selected, 1,000 rows | Selected, 10,000 rows | Moves, 1,000 rows | Moves, 10,000 rows |
| ----------- | ------- | -------------------: | --------------------: | ----------------: | -----------------: |
| off         |     off |                 5.4x |                  6.1x |              173x |               360x |
| off         |      on |                 3.1x |                  3.0x |             15.7x |              18.9x |
| on          |     off |                 6.1x |                  6.9x |              232x |               600x |
| on          |      on |                 3.4x |                  3.1x |             16.8x |              19.7x |

The table also breaks out `shift`, `unshift`, `splice` insertion, and `reverse`. Mutative moves elements natively on a copy. With the plugin off, Immer moves elements through its draft proxy. Removing the first of 10,000 rows took 7.33 µs in Mutative and 6,629 µs in Immer with freezing and patches off. With auto-freeze on, the same operation took 2.83 µs and 6,886 µs. See the [scenario breakdown](./perf-testing/reports/SUMMARY.md#large-arrays).

</details>

<details>
<summary><strong>With patches</strong></summary>

With patches on and auto-freeze off, Mutative was faster in 100 of 126 cases, within 5% in 16 and slower in 10 across the selected workloads. The geometric mean of the time ratios was 2.72x. Pushing a row and inserting a property at 10,000 rows took 60.7 µs with patches and 61.2 µs without. Removing the first row generates 10,000 forward and 10,000 inverse patches.

Times below are microseconds per workload with patches on and auto-freeze off.

| Workload                           |   Rows | Mutative |  Immer | Mutative 1.3.0 |
| ---------------------------------- | -----: | -------: | -----: | -------------: |
| Push a row and insert a property   | 10,000 |     60.7 |    173 |            220 |
| 200 RTK Query-style updates        |      — |    1,119 |  1,316 |          2,179 |
| Remove the first row with `splice` |    100 |     4.71 |   68.7 |          3,012 |
| Insert a row in the middle         |    100 |     4.40 |   35.9 |          1,202 |
| Remove the first row with `shift`  | 10,000 |      382 |  7,723 |        276,615 |
| Reverse the rows                   | 10,000 |      387 |  8,460 |        276,376 |
| Update every row                   | 10,000 |    8,860 | 14,160 |         23,072 |
| Update one of 10,000 records       | 10,000 |    1,185 |  2,188 |          1,234 |

Immer's optional `enableArrayMethods()` plugin passes base elements to optimized predicates and comparators. Immer 11.2.26 passes the regression tests for editing removed objects and reordering nested drafts. See the [plugin benchmarks](./perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods) and [correctness audit](./test/immer-array-methods.md).

</details>

<details>
<summary><strong>Bundle size compared with Immer</strong></summary>

These browser bundles use the ESM entries of Immer 11.2.26 and Mutative 2.1.0 at [`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1). We re-exported the listed functions with esbuild 0.28.2 and `--bundle --minify --platform=browser --target=es2018 --format=esm --legal-comments=none`, set `process.env.NODE_ENV` to `production`, and measured the output with Node's default Brotli compression. The first row exports `create`, `apply`, `current` and `original` for Mutative. For Immer it exports `produce`, `applyPatches`, `current`, `original`, `enablePatches`, `enableMapSet` and `enableArrayMethods`.

| Bundle                                      |  Immer | Mutative |
| ------------------------------------------- | -----: | -------: |
| With patches, `Map`/`Set` and array methods | 8.0 kB |   9.8 kB |
| `produce` / `create` only                   | 5.0 kB |   8.8 kB |

Mutative's `create` includes patches, `Map`/`Set` support and native array methods. See the [array methods FAQ](#faqs) for the supported fast paths and the [Immer regression cases](./test/immer-array-methods.md) for the behavior of its array-method plugin.

</details>

## Features and Benefits

- **Predictable updates** - Change a draft of an object, array, Map or Set. Unchanged branches retain their references.
- **Fast by default** - Mutative creates drafts on demand and moves elements natively on copies of dense, plain arrays. See the [full benchmark results](#performance).
- **Optional freezing** - Turn on [auto-freeze](https://mutative.js.org/docs/advanced-guides/auto-freeze) to catch accidental writes after an update.
- **Support for JSON Patch** - [Patches](https://mutative.js.org/docs/advanced-guides/patches) use the `add`, `remove` and `replace` operations of JSON Patch, and with `pathAsArray: false` and `arrayLengthAssignment: false`, those of objects and arrays are JSON Patch operations.
- **Custom shallow copy** - [Marks](https://mutative.js.org/docs/advanced-guides/mark) draft class instances and other types of immutable data, with their own shallow copies if needed.
- **Support mark for immutable and mutable data** - Marks set what is drafted without changing the data or its classes.
- **Safer mutable data access in strict mode** - [Strict mode](https://mutative.js.org/docs/advanced-guides/strict-mode) makes reads of data that cannot be drafted explicit.
- **Support for reducer** - [Producers](https://mutative.js.org/docs/advanced-guides/currying) work as reducers for Redux and any other immutable state library, and recipes can be async.

## Difference between Mutative and Immer

| Behavior | Mutative 2.1.0 | Immer 11.2.26 |
| :--- | :--- | :--- |
| Auto-freeze by default | Off | On |
| Configuration | Per call or `makeCreator()` | Module defaults or an `Immer` instance |
| Maps and Sets | Built in | `enableMapSet()` |
| Array optimizations | Automatic for common operations | `enableArrayMethods()` plugin |
| Class instances | Choose with `mark` | Mark with `[immerable]` |
| Shallow copies | Custom copy function via `mark` | `setUseStrictShallowCopy()` controls which properties are copied |
| Reads of non-draftable objects | `strict` can reject reads outside `unsafe()` | Returns the object |
| Async recipes | Draft remains usable across `await` | Synchronous drafts only |
| Updated Map and Set subclasses | Keep their class | Become plain Maps and Sets |
| ES2025 Set methods on drafts | Supported | Supported |
| Plain objects used as Map keys | Frozen with auto-freeze | Left unfrozen |
| Patch generation | `enablePatches: true` per call | `enablePatches()` plugin |
| Patch paths | Arrays or JSON Pointer strings | Arrays |

[Comparison with Immer](https://mutative.js.org/docs/extra-topics/comparison-with-immer) covers API mappings, defaults, draft behavior and patch replay, with [compatibility tests](./test/immer-non-support.test.ts) against Immer 11.2.26.

## Installation

```sh
pnpm add mutative
# or `npm install mutative`
# or `yarn add mutative`
```

CDN

- Unpkg: `<script src="https://unpkg.com/mutative"></script>`
- JSDelivr: `<script src="https://cdn.jsdelivr.net/npm/mutative"></script>`
- ES module: `import { create } from 'https://unpkg.com/mutative/dist/mutative.esm.production.min.mjs';`

The package's other ESM files read `process.env.NODE_ENV`, which bundlers and Node.js provide; a browser without a bundler needs the production file above.

Mutative has no dependencies. After Brotli compression, a production browser bundle built with esbuild is about 8.8 kB for `create` alone and 9.8 kB for `create`, `apply`, `current` and `original` together. Both bundles include patches, `Map` and `Set` support and native array methods without plugins.

## Usage

```ts
import { create } from "mutative";

const baseState = {
  foo: "bar",
  list: [{ text: "coding" }],
};

const state = create(baseState, (draft) => {
  draft.list.push({ text: "learning" });
});

expect(state).not.toBe(baseState);
expect(state.list).not.toBe(baseState.list);
```

`create(baseState, recipe, options?)` drafts the base state and passes the draft to the recipe. The recipe changes the draft with ordinary JavaScript, and `create()` returns the next state, which copies the objects that the recipe changed and shares all the others with the base state. The base state does not change.

Use `create()` for more advanced features by [setting `options`](#createstate-fn-options). The [documentation](https://mutative.js.org/docs/getting-started/usages) shows common updates of objects, arrays, Maps and Sets.

## APIs

- [`create()`](#create)
- [`apply()`](#apply)
- [`current()`](#current)
- [`original()`](#original)
- [`unsafe()`](#unsafe)
- [`isDraft()`](#isdraft)
- [`isDraftable()`](#isdraftable)
- [`rawReturn()`](#rawreturn)
- [`makeCreator()`](#makecreator)
- [`markSimpleObject()`](#marksimpleobject)

### `create()`

`create()` produces the next state from the changes that a recipe makes to a draft of the base state, and also makes [producers and manual drafts](#create---currying).

```ts
import { create } from "mutative";

const baseState = {
  foo: "bar",
  list: [{ text: "todo" }],
};

const state = create(baseState, (draft) => {
  draft.foo = "foobar";
  draft.list.push({ text: "learning" });
});
```

The recipe changes the draft and `create()` returns the next state, leaving `baseState` intact. To [return a child as the next state](https://mutative.js.org/docs/api-reference/create#returning-a-new-state), leave the entire draft unchanged. In 2.1.0, changing one branch and returning another throws, even when the returned branch was untouched.

The recipe can be an async function: `create()` then returns a Promise of the result, and the draft stays usable until that Promise settles. `create()` recognizes the Promises of the current JavaScript realm only, so an async function from another realm, such as a `vm` context or an iframe, needs a wrapper from this realm: `create(baseState, async (draft) => { return await recipe(draft); })`. TypeScript types the result as a Promise as well, except with an explicit state type that is a type parameter, as in `create<T>(base, async (draft) => { … })` in a generic function, or that includes Promises, such as `object` or `unknown`, which gives the state type itself. In generic code, leave out the type argument: `create(base, async (draft) => { … })` gives `Promise<T>`, and `create(async (draft: T) => { … })` gives `(base: T) => Promise<T>`.

#### `create(state, fn, options)`

The `options` argument is optional; [`makeCreator()`](#makecreator) sets defaults for it.

- `strict` - `boolean`, the default is `false`.

  In strict mode, reading an object that cannot be drafted from a draft, such as a `Date` or a class instance that no mark makes draftable, or a value that `mark` makes mutable, throws unless the read happens inside [`unsafe()`](#unsafe). A value that the recipe returns with [`rawReturn()`](#rawreturn) is still searched for drafts, and development builds warn when it holds one. In development builds, strict mode also warns once when a recipe leaves 1,000 or more drafts unchanged, as a search through a large draft array does; see [`current()`](#current) for searching without creating drafts.

  Strict mode checks every value that the recipe reads, so enable it in development and disable it in production, for example with `strict: process.env.NODE_ENV !== 'production'`.

- `enablePatches` - `boolean | { pathAsArray?: boolean; arrayLengthAssignment?: boolean }`, the default is `false`.

  `true` makes `create()` return `[nextState, patches, inversePatches]`. An object sets the shape of the patches as well:

  - `pathAsArray`, `true` by default: a path is an array of keys, such as `['list', 0]`. With `false`, it is a JSON Pointer string, such as `'/list/0'`. A string path holds only strings, so it cannot name a Map key that is not a string, or a symbol key: with `pathAsArray: false`, the patch of `draft.set(1, 'b')` would set the key `'1'`. Keep the default array paths for such keys; development builds throw an error when a string path would hold one.
  - `arrayLengthAssignment`, `true` by default: an array that gets shorter gets a `replace` patch of its `length`. With `false`, it gets a `remove` patch for each index that it loses, which takes more time for large arrays.

  With `pathAsArray: false` and `arrayLengthAssignment: false`, the patches of objects and arrays are JSON Patch operations ([RFC 6902](https://datatracker.ietf.org/doc/html/rfc6902)); see the [related discussion](https://github.com/unadlib/mutative/issues/6).

  TypeScript types the result from the type of `enablePatches` in the options passed to `create()` or `makeCreator()`: `true` or an object gives `[state, patches, inversePatches]`, and `boolean` gives either. Options typed `{ enablePatches: true }` that may be `undefined`, such as an optional parameter of a wrapper, or typed `{ enablePatches?: true }` still give the tuple, although `create()` returns the state alone when patches are off; type the flag as `boolean` there. With an explicit state type, TypeScript infers no other type argument, so pass `boolean` as the type argument for `enablePatches` as well, as in `create<State, false, boolean>(base, recipe, options)` or `create<State, [], false, boolean>(recipe, options)`.

- `enableAutoFreeze` - `boolean`, the default is `false`.

  Freeze the next state deeply, also the parts that it shares with the base state, and, in development builds, throw for an object that holds itself.

- `mark` - `Mark | Mark[]`, where `Mark` is `(target, { mutable, immutable }) => 'mutable' | 'immutable' | (() => copy) | undefined`.

  A mark decides how a value is drafted. It receives each value that the recipe reads, and returns:

  - `'immutable'` to make the value draftable, such as a class instance, which is then copied when the recipe changes it.
  - `'mutable'` to keep the value out of drafts: the recipe reads and changes it in place, as it does all the values that it holds.
  - A function that returns a shallow copy of the value, which drafts it with that copy. Patches and auto-freeze must be off, and some patches might not apply to such values.
  - `undefined` to draft the value as usual.

  With an array of marks, the first one that returns a value decides. When a mark makes every object immutable, as `() => 'immutable'` does, patches and auto-freeze work as usual. A marked instance keeps all its own properties, including fields that shadow prototype setters or read-only properties. See [Copying marked instances](https://mutative.js.org/docs/advanced-guides/mark#copying-marked-instances).

#### `create()` - Currying

- A base state without a recipe gives a draft and a `finalize()` function, which returns what `create()` returns with a recipe:

```ts
const [draft, finalize] = create(baseState);
draft.foo = "foobar";
const state = finalize();
```

> Options follow the base state, as in `const [draft, finalize] = create(baseState, { enableAutoFreeze: true });`.

> Call `finalize()` only once. When it throws, for example because a development build rejects a patch path, the drafts are not revoked as they are when a recipe fails: they stay writable, and a second `finalize()` returns a state that can hold a revoked draft, with patches that miss changes. Create a new draft from the base state instead.

- A recipe without a base state gives a producer, which takes the base state and passes its other arguments to the recipe:

```ts
const produce = create((draft) => {
  draft.foo = "foobar";
});
const state = produce(baseState);
```

> Options follow the recipe, as in `const produce = create((draft) => {}, { enableAutoFreeze: true });`.

#### `create()` on a draft

A recipe can pass a draft to a helper that calls `create()`. Unlike Immer's `produce`, which drafts the draft itself, `create()` drafts a copy of its current state, `current(draft)`: the values that the helper's recipe leaves unchanged are objects of the base state. Assigning the result back into the outer draft is safe, but changing one of those values afterwards changes the base state, because the outer draft returns an assigned value as it is ([#160](https://github.com/unadlib/mutative/issues/160)). Development builds warn once when `create()` receives a draft with a recipe.

```ts
const state = create(baseState, (draft) => {
  draft.node = create(draft.node, (node) => {
    node.name = "renamed";
  });
  // `draft.node` is now the helper's result, and `draft.node.metadata` is an
  // object of `baseState`: writing to it here would change `baseState`.
});
```

To avoid it, let such a helper change a draft in place, and call `create()` only on other values:

```ts
type Item = { name: string; metadata: { value: string } };

function rename(item: Item, name: string): Item {
  if (isDraft(item)) {
    item.name = name;
    return item;
  }
  return create(item, (draft) => {
    draft.name = name;
  });
}
```

On a draft, `rename()` returns the draft itself, so the outer recipe changes its result through the outer draft, and the values that it leaves unchanged keep their references. Unlike a call to `create()`, it changes the outer draft even if the caller discards the result.

Where that does not fit, make such changes in the helper's recipe, or through the outer draft before calling the helper. If the helper's result must not share objects with the base state, give `create()` a deep copy, as in `create(structuredClone(current(draft)), recipe)`, at the cost of copying the draft on each call and of new references for the values that the recipe leaves unchanged; `structuredClone` turns class instances into plain objects and throws on functions. To catch such writes, enable `enableAutoFreeze` in development, for example with `makeCreator({ enableAutoFreeze: process.env.NODE_ENV !== 'production' })` for such helpers: it freezes the helper's result together with the objects of the base state that it shares, so a write to them throws instead of changing the base state, as Immer's default auto-freeze does.

A draft belongs to the `create()` call that made it, also the draft that `create(base)` returns. Do not store it in the draft of another call, or in an object that you assign there: it is revoked when its own call ends, so the other call's result can hold a draft that throws when it is read, and a Set draft that received it may no longer find it with `has()` or `delete()`. Store `current(draft)`, the original object or the result of that call instead.

### `apply()`

`apply()` applies patches, such as those that `create()` returns with `enablePatches`, and returns the next state.

```ts
import { create, apply } from "mutative";

const baseState = {
  foo: "bar",
  list: [{ text: "todo" }],
};

const [state, patches, inversePatches] = create(
  baseState,
  (draft) => {
    draft.foo = "foobar";
    draft.list.push({ text: "learning" });
  },
  {
    enablePatches: true,
  },
);

const nextState = apply(baseState, patches);
expect(nextState).toEqual(state);
const prevState = apply(state, inversePatches);
expect(prevState).toEqual(baseState);
```

#### `apply(state, patches, options)`

The `options` argument is optional. `enableAutoFreeze`, `strict` and `mark` work as the [options of `create()`](#createstate-fn-options) do. Pass `apply()` the same `mark` as the `create()` calls that generated the patches, so that it drafts the same values, such as class instances.

```ts
const baseState = { foo: { bar: "test" } };

// This will create a new state.
const result = apply(baseState, [
  {
    op: "replace",
    path: ["foo", "bar"],
    value: "test2",
  },
]);
expect(baseState).not.toEqual({ foo: { bar: "test2" } });
expect(result).toEqual({ foo: { bar: "test2" } });
```

`mutable: true`, available since Mutative 1.2.0, changes the state in place instead, and `apply()` then returns `undefined`:

```ts
const baseState = { foo: { bar: "test" } };

// This will modify baseState directly
apply(
  baseState,
  [
    {
      op: "replace",
      path: ["foo", "bar"],
      value: "test2",
    },
  ],
  {
    mutable: true,
  },
);
expect(baseState).toEqual({ foo: { bar: "test2" } });
```

> The `mutable` option cannot be combined with the other options, which development builds report with a warning. It throws for a patch that replaces the root state with another value, such as the patch of a recipe that returns a new state, because the state cannot be replaced in place.

> `apply()` throws for a patch path through the `__proto__` or `constructor` of an object or array, or through the `prototype` of a function, so that patches cannot change the prototypes of objects; Map keys of these names are ordinary keys. It reads the other path segments as properties, as Immer does, and does not guard against prototypes that other code has already changed.

> Patches add and remove Set elements by value, also a changed element of a Set that added or removed elements, and `apply()` copies patch values, so inverse patches cannot remove an object that `apply()` added to a Set, as in an undo after a redo. `apply()` also appends the elements that it adds, so such a Set can hold its elements in another order, and the patches of a later recipe, which find Set elements by position, can then change another element. See [Sets of objects](https://mutative.js.org/docs/advanced-guides/patches#sets-of-objects).

### `current()`

`current(draft)` returns a snapshot of the current value of a draft, with the changes that the recipe has made so far and without the proxies of the draft.

- For a draft that the recipe has not changed, it returns the original value without copying it.
- A changed draft is copied, together with its changed descendants, on every call, so each call returns new objects for it. Take one snapshot for a series of reads rather than calling `current()` in a loop.

```ts
const state = create({ a: { b: { c: 1 } }, d: { f: 1 } }, (draft) => {
  draft.a.b.c = 2;
  expect(current(draft.a)).toEqual({ b: { c: 2 } });
  // The node `a` has been modified.
  expect(current(draft.a) === current(draft.a)).toBeFalsy();
  // The node `d` has not been modified.
  expect(current(draft.d) === current(draft.d)).toBeTruthy();
});
```

`current()` is also the cheap way to search a large array of objects. When the base array holds plain objects, `draft.list.find()` creates a draft for each object it visits. `current(draft.list)` is the original array while the recipe has not changed it; otherwise it is a copy that holds the current value of each changed element and the original object of every other one. Its indices are those of the draft, also after the recipe added, removed or moved elements. Search it and change the match through the draft. Its elements are not drafts, so the callback must only read them.

```ts
const state = create(baseState, (draft) => {
  const index = current(draft.list).findIndex((item) => item.text === "todo");
  draft.list[index].done = true;
});
```

### `original()`

Get the original value from a draft.

```ts
const baseState = {
  foo: "bar",
  list: [{ text: "todo" }],
};

const state = create(baseState, (draft) => {
  draft.foo = "foobar";
  draft.list.push({ text: "learning" });
  expect(original(draft.list)).toEqual([{ text: "todo" }]);
});
```

`original()` reflects the state before the recipe's changes, so an index found in `original(draft.list)` no longer matches the draft once the recipe has added, removed or moved elements. To search a draft array, use [`current()`](#current).

### `unsafe()`

When strict mode is enabled, reading a value that Mutative does not draft, such as a `Date`, a class instance that no mark makes draftable, or a value that a mark makes mutable, throws outside `unsafe()`.

```ts
import { create, unsafe } from "mutative";

const baseState = {
  createdAt: new Date(Date.UTC(2020, 0, 1)),
  updatedAt: new Date(Date.UTC(2020, 0, 1)),
};

const state = create(
  baseState,
  (draft) => {
    const year = unsafe(() => draft.createdAt.getUTCFullYear());
    expect(year).toBe(2020);
    // Assigning a value is no read and needs no unsafe().
    draft.updatedAt = new Date(Date.UTC(2021, 0, 1));
  },
  {
    strict: true,
  },
);
```

Mutative does not copy the values that it does not draft, so changing one of them, such as with `draft.createdAt.setFullYear(2000)`, changes the base state as well. Replace such values, or mark their class as immutable so that Mutative drafts them.

> If you'd like to enable strict mode by default in a development build and turn it off for production, you can use `strict: process.env.NODE_ENV !== 'production'`.

### `isDraft()`

Check if a value is a draft.

```ts
const baseState = {
  date: new Date(),
  list: [{ text: "todo" }],
};

const state = create(baseState, (draft) => {
  expect(isDraft(draft.date)).toBeFalsy();
  expect(isDraft(draft.list)).toBeTruthy();
});
```

### `isDraftable()`

Check if a value is draftable: plain objects, arrays, Maps and Sets are, and other values are when a `mark` makes them draftable.

```ts
const baseState = {
  date: new Date(),
  list: [{ text: "todo" }],
};

expect(isDraftable(baseState.date)).toBeFalsy();
expect(isDraftable(baseState.list)).toBeTruthy();
```

> A mark makes other values draftable. Pass `isDraftable()` the same `mark` as the `create()` calls, as in `isDraftable(value, { mark })`, to get their answer.

### `rawReturn()`

For ordinary updates, change the draft directly. When replacing the whole state with a value that contains no drafts, wrap it in `rawReturn()` so `create()` can skip the draft search. `rawReturn(undefined)` makes `undefined` the next state. See the [whole-state replacement benchmarks](./perf-testing/reports/SUMMARY.md#replacement-returns-with-rawreturn-and-default-freeze-settings).

Mutative searches the value a recipe returns for drafts, so that drafts mixed into it are replaced. With auto-freeze enabled, production builds do not search frozen objects or the values they hold, so returning an earlier, frozen state, or state built from one, costs little even without `rawReturn()`. Development builds still search them and throw when they find a draft there, so never put a draft in a frozen object or in a value it holds.

```ts
const baseState = { id: "test" };
const state = create(baseState as { id: string } | undefined, (draft) => {
  return rawReturn(undefined);
});
expect(state).toBe(undefined);
```

> If the return value mixes drafts, you should not use `rawReturn()`.

```ts
const baseState = { a: 1, b: { c: 1 } };
const state = create(baseState, (draft) => {
  if (draft.b.c === 1) {
    return {
      ...draft,
      a: 2,
    };
  }
});
expect(state).toEqual({ a: 2, b: { c: 1 } });
expect(isDraft(state.b)).toBeFalsy();
```

If you use `rawReturn()`, we recommend that you enable `strict` mode in development.

```ts
const baseState = { a: 1, b: { c: 1 } };
const state = create(
  baseState,
  (draft) => {
    if (draft.b.c === 1) {
      return rawReturn({
        ...draft,
        a: 2,
      });
    }
  },
  {
    strict: true,
  },
);
// it will warn `The return value contains drafts, please don't use 'rawReturn()' to wrap the return value.` in strict mode.
expect(state).toEqual({ a: 2, b: { c: 1 } });
expect(isDraft(state.b)).toBeFalsy();
```

### `makeCreator()`

`makeCreator()` only takes [options](#createstate-fn-options) as the first argument, resulting in a custom `create()` function.

```ts
const baseState = {
  foo: {
    bar: "str",
  },
};

const create = makeCreator({
  enablePatches: true,
});

const [state, patches, inversePatches] = create(baseState, (draft) => {
  draft.foo.bar = "new str";
});
```

### `markSimpleObject()`

`markSimpleObject()` is a mark function that makes simple objects draftable: plain objects, objects without a prototype, such as those of `Object.create(null)`, and plain objects of other realms, such as same-origin iframes.

```ts
const baseState = {
  foo: {
    bar: "str",
  },
  simpleObject: Object.create(null),
};

const state = create(
  baseState,
  (draft) => {
    draft.foo.bar = "new str";
    draft.simpleObject.a = "a";
  },
  {
    mark: markSimpleObject,
  },
);

expect(state.simpleObject).not.toBe(baseState.simpleObject);
```

See the [API reference](https://mutative.js.org/docs/api-reference) on the website for every option and behavior, and the [generated API docs](./docs/README.md) for the type signatures.

## Using TypeScript

Mutative's types support TypeScript 5.0 and later; the package checks compile them with TypeScript 5.0. The [TypeScript guide](https://mutative.js.org/docs/advanced-guides/typescript) describes how they type drafts, results and producers.

- `castDraft()`
- `castImmutable()`
- `castMutable()`
- `Draft<T>`
- `Immutable<T>`
- `Patches`
- `Patch`
- `Options<O, F>`

## Integration with React

- [use-mutative](https://github.com/mutativejs/use-mutative) - Update React state with `useMutative()` and `useMutativeReducer()`.
- [use-travel](https://github.com/mutativejs/use-travel) - A React hook for state time travel with undo, redo, reset and archive functionalities.
- [zustand-mutative](https://github.com/mutativejs/zustand-mutative) - A Zustand middleware that makes `set()` take a Mutative recipe.

[Using Mutative with React](https://mutative.js.org/docs/getting-started/mutative-with-react) shows `create()` with `useState()` and `useReducer()`, and the [ecosystem](https://mutative.js.org/docs/extra-topics/mutative-ecosystem) lists the integrations for Jotai, XState, Yjs, undo and redo, and more.

## FAQs

- I'm already using Immer, can I migrate smoothly to Mutative?

Most recipes need few changes. Start with the [migration checklist](https://mutative.js.org/docs/advanced-guides/migration#checklist). Compare the [defaults and patch formats](https://mutative.js.org/docs/extra-topics/comparison-with-immer) if your code relies on freezing, undo or redo.

> Mutative, like Immer, needs `Proxy`. On Android, React Native supports it since version 0.59 with JavaScriptCore and since version 0.64 with [Hermes](https://reactnative.dev/blog/2021/03/12/version-0.64#hermes-with-proxy-support).

- Can Mutative be integrated with Redux?

Yes. A [producer](https://mutative.js.org/docs/advanced-guides/currying) with an action argument is a reducer, and a recipe can return a new state, for example the initial state with [`rawReturn()`](#rawreturn). Redux Toolkit drafts state with Immer in `createSlice()` and `createReducer()`, and an RFC to make its [`produce()` configurable](https://github.com/reduxjs/redux-toolkit/pull/3074) is open.

- Which array methods run natively on drafts?

For a plain array with no holes, `shift`, `unshift`, `splice` and `reverse` can move elements directly on a copy. An explicit `undefined` counts as an element. Removing a draftable object from the base array still returns a draft. [Newly inserted objects and non-draftable values](https://mutative.js.org/docs/getting-started/correctness#which-values-become-drafts) can keep their original references.

`indexOf`, `lastIndexOf` and `includes` can search the current array natively. Arrays of primitives also support native `join` and, when dense, `sort` with or without a comparator. Methods such as `find`, `filter` and `map` visit elements through the draft. So do `at`, `slice`, `fill` and `copyWithin`.

Mutative uses the proxy for moves on sparse arrays, for array subclasses, for arrays with an own `constructor` or `Symbol.isConcatSpreadable`, and when a custom `mark` is present. If converting an argument such as `fromIndex` or a `splice` index can run user code, the proxy handles that conversion so the operation observes any changes to the array.

The optimizations target data arrays. A getter on an array index may run a different number of times or in a different order, affecting its side effects and the identity of objects it returns. With auto-freeze, Mutative may read a getter twice when copying a frozen, sealed or non-extensible array.

Optimized searches give the same results as the proxy path, comparing elements as a read returns them. Drafts, values assigned in the recipe, non-draftable objects and primitives are found. A draftable object of the base state is drafted when it is read, so its original reference is never found, whether or not it was read before, unless the recipe assigned or inserted it and it is not at its original index; use [`original()`](#original) to search the base state, for example `original(draft.list).indexOf(item)`. The search never reads a property of the value it is given.

In strict mode, outside [`unsafe()`](#unsafe), optimized calls on an array that may hold objects take the proxy path unchanged, so reading a non-draftable element fails exactly as it always did; arrays of primitives, recognized with `typeof` alone, keep the native paths. Elements are moved and compared without being inspected, while the proxy path inspects each element it reads. An element that is itself a Proxy may therefore see fewer calls to its internal methods on the native paths, never more and never at other times; a revoked Proxy element that a search passes over, for example, does not throw there.

Callbacks in `forEach`, `map`, `filter` and `find` can edit drafted elements. Use [`current()`](#current) for read-only scans of large arrays.

- Can a recipe change a Map draft while iterating over it?

Yes. Deleting the entry being visited and changing the values of other entries work as on a Map, and Set drafts iterate like Sets. One difference remains: an iteration over a Map draft that starts before the recipe has changed that Map, or read an object value from it, walks the entries of the base Map. An entry that the recipe deletes later in such an iteration is still visited, with `undefined` as its value, and an entry that it adds is not visited. To delete other entries while iterating, iterate over `Array.from(draft.keys())` and skip the keys for which `draft.has()` returns false.

- Do the Set methods such as `union()` and `isSubsetOf()` work on Set drafts?

Yes, but they compare elements as iterating the draft returns them. An object of the base state is a draft there, so these methods do not match it with the original object, although `has()` accepts the original object. To compare a Set draft with objects of the base state, call the method on `current(draft)`, in which unchanged objects keep their identity, or on `original(draft)` for the base state, or compare ids, for example `[...draft].filter((item) => ids.has(item.id))`. This applies to `union()`, `intersection()`, `difference()`, `symmetricDifference()`, `isSubsetOf()`, `isSupersetOf()` and `isDisjointFrom()`.

- Can a draft be a Map key?

No. Map keys are used as they are, and a draft is revoked when its producer ends, so a Map that kept a draft as a key, and the patches that name that key, would hold a revoked draft, whose properties throw when they are read. Use `original(draft)`, `current(draft)` or an id as the key. Development builds throw when a recipe passes a draft to the `set()` method of a Map draft.

- Does Mutative support shared references?

Yes, Mutative supports shared references, but **each path to a shared object gets its own independent draft**. Modifications to one path do not automatically reflect in others. If you want to preserve shared references in the result, you must explicitly assign them (e.g., `draft.b = draft.a`). [Read more details](https://mutative.js.org/docs/extra-topics/shared-references).

## Migration from Immer to Mutative

[Comparison with Immer](https://mutative.js.org/docs/extra-topics/comparison-with-immer) maps the APIs and explains behavioral differences. The [migration guide](https://mutative.js.org/docs/advanced-guides/migration) also covers manual drafts, classes and async recipes. Check [the resulting state, shared references and patch replay](https://mutative.js.org/docs/getting-started/correctness) on representative updates in your application.

> [mutative-compat](https://github.com/exuanbo/mutative-compat) provides an Immer-style API over Mutative. You can migrate calls gradually and run the same assertions after each change.

1. `produce()` -> `create()`

Mutative leaves the next state unfrozen unless `enableAutoFreeze` is set, while Immer freezes it by default.

> Check whether your code relies on frozen state, for example to catch accidental mutations. If it does, enable auto-freeze in Mutative.

```ts
import { produce } from "immer";

const baseState = [
  { title: "Learn TypeScript", done: true },
  { title: "Try Immer", done: false },
];

const nextState = produce(baseState, (draft) => {
  draft[1].done = true;
  draft.push({ title: "Tweet about it", done: false });
});
```

Use Mutative

```ts
import { create } from "mutative";

const baseState = [
  { title: "Learn TypeScript", done: true },
  { title: "Try Mutative", done: false },
];

const nextState = create(baseState, (draft) => {
  draft[1].done = true;
  draft.push({ title: "Tweet about it", done: false });
});
```

2. `Patches`

```ts
import { applyPatches, enablePatches, produceWithPatches } from "immer";

enablePatches();

const baseState = {
  age: 33,
};

const [nextState, patches, inversePatches] = produceWithPatches(
  baseState,
  (draft) => {
    draft.age++;
  },
);

const state = applyPatches(nextState, inversePatches);

expect(state).toEqual(baseState);
```

Use Mutative

```ts
import { create, apply } from "mutative";

const baseState = {
  age: 33,
};

const [nextState, patches, inversePatches] = create(
  baseState,
  (draft) => {
    draft.age++;
  },
  {
    enablePatches: true,
  },
);

const state = apply(nextState, inversePatches);

expect(state).toEqual(baseState);
```

3. Return `undefined`

```ts
import { nothing, produce } from "immer";

const baseState: { count: number } | undefined = { count: 1 };

const nextState = produce(baseState, () => nothing);
```

Use Mutative

```ts
import { create, rawReturn } from "mutative";

const baseState: { count: number } | undefined = { count: 1 };

const nextState = create(baseState, () => rawReturn(undefined));
```

## Mutative 2.1.0 release notes

Mutative 2.1.0 keeps the public API and defaults of 2.0.2. This release tightens checks on ambiguous updates and fixes how patches and collections behave. See the [correctness checks](https://mutative.js.org/docs/getting-started/correctness) and [performance report](./perf-testing/reports/SUMMARY.md#upgrading-from-202) when evaluating the upgrade.

- **Patch paths.** With `pathAsArray: false`, replacing the root now uses `''`. The string `'/'` names a property with an empty key. If TypeScript knows only that `pathAsArray` is a `boolean`, use `Array.isArray(patch.path)` before calling array methods. Applying a child patch after replacing the root with `null` or a primitive throws `CannotApplyPatch` (production error #14).
- **Recipe returns.** Changing a draft and returning an unchanged child now throws. To keep the changes, let the recipe finish without returning a value. To select a child, return it from a recipe that makes no changes.
- **Array writes.** Use `length` or a canonical array index from `0` through `4294967294`. Keys such as `''`, `'00'` and `'4294967295'` throw. The legacy spellings `'+0'` and `'-0'` remain accepted.
- **Auto-freeze.** Functions, typed arrays, Node.js Buffers and DataViews stay as they are. Production builds assume unchanged fields of a frozen base are already deeply frozen. If you shallow-freeze the base with `Object.freeze()`, changing one field can leave other nested objects mutable in production even when development freezes them. Use a state produced with `enableAutoFreeze: true` for successive updates.
- **Collections and marks.** Set drafts use stored member order when generating patches, clearing a Set and freezing its members, even with a custom iterator. Strict reads and `current()` recognize drafts marked by the identity of their original instances. When replaying patches, `apply()` looks for marked Map keys along the patch path and in draftable payloads. Use stable IDs for references across unrelated branches or serialized patches.

## Migration from Mutative v1 to v2

Mutative v2 keeps the v1 API. The changes below, made since v1.3.0, can affect existing code.

### Build output and package entries

- **ES2018 output.** Every build targets ES2018 instead of ES2015, so object spread stays native. Engines that support Proxy but not ES2018 syntax, such as Chrome 49–59, Firefox 18–54, Safari 10–11.0 and Edge 12–18, need Mutative transpiled by your build.
- **Bundlers.** The ESM entry compares `process.env.NODE_ENV` at each development check instead of always running development code. Production bundles, in which the bundler defines `NODE_ENV` as `production`, drop the development checks and warnings and throw minified errors, as CommonJS consumers already did. Bundles that target Node.js without defining `NODE_ENV`, such as esbuild with `platform: 'node'`, now include both CommonJS builds; define `NODE_ENV` or keep Mutative external.
- **Node.js ESM.** In Node.js, `import` resolves a module that re-exports the CommonJS build, so `import` and `require` share one instance and both follow `NODE_ENV`. Previously, `import` always ran the development ESM build as a separate instance.
- **Without a bundler.** `dist/mutative.esm.mjs` and `dist/mutative.esm.js` read `process.env.NODE_ENV` when they load, so loading them without a bundler, from a `<script type="module">` with a raw CDN URL or in another runtime without `process`, fails with `process is not defined`. Load `dist/mutative.esm.production.min.mjs` instead, or the UMD build that the `unpkg` and `jsdelivr` fields point to.
- **Production errors.** Production builds throw `Minified Mutative error #<code>` with a link to the [errors page](https://mutative.js.org/docs/extra-topics/errors) instead of the full message, also for `apply()`, `original()` and `rawReturn()`. Development builds keep the messages. Code that matches error messages in production must match the codes instead.

### Patches

- **Order.** The patches of a nested draft now come before those of its parents, the order Immer uses. For example, `const item = draft.list[0]; draft.list.length = 0; item.text = 'b'; draft.item = item;` yields the `list` length replace before the `item` add. Applying the patches gives the same state as before, and replace patches that only restated an unchanged draft at its original index are no longer emitted.
- **Values.** A patch value that was a draft is now the object that the next state holds instead of a deep copy, and it is frozen with the state when `enableAutoFreeze` is on. The exception is a changed draft held by a container that the recipe first read after the draft, as in `const item = draft.a; item.x = 1; draft.b.item = item;`: the container's patches carry a copy of the draft's final value, which the next state does not hold and auto-freeze does not freeze. When copying draftable patch values, `apply()` preserves [Map key references found along the patch path or in the batch](https://mutative.js.org/docs/api-reference/apply#patch-values-and-map-keys). Copy a patch value before mutating it.
- **Moved drafts.** A changed draft that leaves its key, because `sort()` or an assignment moved it or another value replaced it there, no longer emits patches under its old path; the patches of its parent carry its value. In v1, the patches of such a recipe could fail to apply, for example the inverse patches once a primitive took the old key.
- **Set items.** A changed item of a Set that also added or removed items is carried by the Set's `remove` and `add` patches. v1 also emitted patches under the item's position in the changed Set, which replay applied to whatever sat at that position in the base Set, or could not apply at all. A Set that only changed its items keeps the patches under each item's position.
- **Original objects assigned over drafts.** Assigning the original object of a draft to the key that holds the draft is recorded like any other assignment: when the draft was read at that key, the key holds its original value again and emits no patch; when the draft was moved there from another key, the key emits the patch of that assignment. In v1, both cases emitted a `remove` patch for an object key that the state kept, and the second emitted no patch for an array element, so replaying the patches dropped the key or lost the element.

### Arrays

- `shift`, `unshift`, `splice` and `reverse` run natively on the draft's copy of a plain array, and `indexOf`, `lastIndexOf` and `includes` search it natively; see [which array methods run natively](#faqs). For data arrays, the results are those of v1 and the patches replay in both directions. An accessor property on an array index is read as a data value, so its getter may run a different number of times.
- `current()` of a changed array copies the current array instead of reading every element through the draft. Base elements that a native method moved and that hold drafts of an outer `create()` call are left as they are, as unmoved elements always were.
- To search a large array without drafting each element it visits, search `current(draft.list)` and change the match through the draft; see [`current()`](#current).

### Returned values

- With `enableAutoFreeze`, production builds no longer search frozen objects in a value returned from a recipe, the returned value included, or the values they hold, for drafts, and leave a draft there unresolved. Development builds still search them and throw when they find one, also in an unfrozen object that a frozen one holds, where v1 replaced it. Never put a draft in a frozen object or in a value it holds. Without auto-freeze, returned values are searched as in v1.

### Development builds

- In strict mode, development builds warn once when a recipe leaves 1,000 or more drafts unchanged, as a search through a large draft array does.
- In strict mode, `rawReturn()` of a value without drafts no longer prints contradictory warnings.
- Development builds warn once when `create()` receives a draft with a recipe, since it drafts a copy of the draft's current state, `current(draft)`, as v1 did; see [`create()` on a draft](#create-on-a-draft).
- With `enablePatches: { pathAsArray: false }`, development builds throw when a patch path would hold a Map key that is not a string, or a symbol key, as a string path cannot name such a key: applying the patch writes another key, for example `'1'` instead of `1`, or fails for a change below that key. Production builds still generate such patches, as v1 did, and still throw a `TypeError` for a symbol key. Keep the default array paths for such keys.
- With `enableAutoFreeze`, development builds report a circular reference only for an object that holds itself. A changed draft that holds its original, as `draft.prev = original(draft)` makes it, or that links to a shared object through another path no longer throws; production builds always froze such states. For a real cycle, the error names the path of the object that repeats, which can be one key longer than in v1.
- Development builds throw when a recipe passes a draft to the `set()` method of a Map draft, as in `draft.map.set(draft.key, value)`: Map keys are used as they are, so the next state would keep the draft as a key, revoked, and reading its properties would throw. Production builds still keep such a key, as v1 did. Use `original(draft)`, `current(draft)` or an id as the key.

### TypeScript

- `create()` with an explicit state type and an async recipe, such as `create<State>(base, async (draft) => { … })`, returns `Promise<State>`, and so do curried producers; v1 typed the result as `State`. A state type that is a type parameter, as in a generic function, or that includes Promises, such as `object` or `unknown`, still gives the state type for async recipes and for recipes that may return a Promise, as in v1; leave out the type argument in generic code.
- `apply()` accepts `enableAutoFreeze: true` and then returns `Immutable<State>`, as `apply<State, true>()` does; v1 rejected the option and typed the frozen result as mutable. With `enableAutoFreeze` typed as `boolean` or optional `true`, the result is `State | Immutable<State>`. With `mutable` typed as `boolean`, optional `boolean`, or optional `true`, `apply()` returns `State | void`.
- A curried producer whose recipe annotates its draft and returns a new state, such as `create((draft: State) => ({ ...draft, count: 0 }))`, returns `State`, or `Promise<State>` for an async recipe. v1 typed such a call as a manual draft, so calling the producer did not compile. A recipe whose draft is annotated with a type parameter, as in `create((draft: T) => { … })` in a generic function, also gives a producer, which v1 typed as a manual draft as well.
- With an explicit state type, a recipe that may or may not return a Promise, such as one typed `(draft: State) => void | Promise<void>`, gives `State | Promise<State>`, also for a primitive state type, such as `number`, and in curried producers and creators from `makeCreator()`. v1 typed the result as `State`.

### Fixes that change results

- With `enablePatches`, every changed item of a Set keeps its changes. In v1, when two or more items of a Set that was not the root changed below their first level, the state kept the change of only one of them.
- A Set that receives an unchanged draft holds the original object, as the rest of the state does, instead of the draft's shallow copy.
- A Set draft that the recipe moves to another place, such as another key, an array, a Map, another Set or a new object, keeps its added, deleted and changed items there when its old place gets another value or is removed; v1 kept its original items.
- A draft of a Set subclass changes its copy, an instance of the subclass, as Map drafts do: the subclass's own `add`, `has`, `delete` and `clear` take effect during the recipe, while the draft iterates the items in the order in which the Set holds them. v1 kept the items of a changed Set in a separate map, which bypassed those methods until it rebuilt the Set after the recipe. As a Map subclass's `set` already had to in v1, a Set subclass's `add` must store the value that it receives: an `add` that stores a copy of a draft, or of an object that holds drafts, leaves those drafts in the next state, where reading them throws.
- Assigning `undefined` to a key that `delete`, `shift`, `unshift` or a shrinking `splice` removed from a draft adds the key back; v1 left a hole or kept the shorter length.
- Deleting an array index that the current draft does not own changes nothing, as in JavaScript. In v1, deleting an index already absent from the original array could create an `undefined` element and, if it was past the end, lengthen the array. This also fixes the v2.0.0 regression where deleting an index removed earlier in the same recipe grew the array again; v1 kept the shortened array ([#212](https://github.com/unadlib/mutative/issues/212)).
- Assigning to a key that a draft holds as an own data property sets that property, as in JavaScript, also when a prototype defines a setter of that name. v1 called the setter through the draft instead, and assigning an own `__proto__` key, as `JSON.parse()` creates one, threw. Copying a marked instance also preserves a shadowing field without calling the prototype setter. See [Copying marked instances](https://mutative.js.org/docs/advanced-guides/mark#copying-marked-instances).
- Under a `mark` that returns `mutable`, a value that the recipe assigned or moved is read back as assigned, through the draft and in `current()`; v1 returned the original value.
- `current()` of a draft whose state holds a plain Set with drafts returns a snapshot; v1 threw.
- `current()` snapshots an object that the recipe assigned and that `mark` makes draftable, such as a class instance, together with the drafts it holds; v1 returned the object as it was, so a later change to those drafts showed through the snapshot.
- With `enableAutoFreeze`, Map and Set instances are frozen too, so adding a property or replacing a method fails as on any frozen object; v1 only replaced their mutators. Later producers skip a frozen Map or Set instead of walking its entries again, and a Map or Set that holds itself no longer overflows the stack in production builds.
- The iterators that Map and Set drafts return behave like built-in iterators: iterating one that was partly consumed continues where it stopped, and iterator helpers such as `toArray()` are available where the engine has them. In v1, iterating such an iterator started over, and only a Map's `keys()` had the helpers.
- Consume Map value and entry iterators, and all Set iterators, while their draft is active. After the producer finishes or fails, or a manual draft is finalized, an iterator cannot yield another value and throws a `TypeError`. Lazy iterator helpers follow the same lifetime; an exhausted iterator stays exhausted. Map keys are not drafted, and `keys()` continues to return a native iterator.
- `apply()` copies the own symbol keys of patch values, and an own `__proto__` key, as `JSON.parse()` creates one, stays a data property. v1 dropped symbol keys there and turned an own `__proto__` key into the prototype of the copy.
- `apply()` rejects a patch whose path ends in `__proto__` on an object or array, as it rejects `__proto__` earlier in a path. Coercible property keys, such as a boxed string, are checked after conversion too. With `mutable: true`, v1 assigned the value and so replaced the prototype of the object.
- In a patch path, `apply()` reads an item of a Set only at its index, such as `1` or `'1'`, and throws for any other key, such as `__proto__`. v1 read any property of an array of the Set's items there, which let a path through `__proto__` reach `Array.prototype`.
- `apply()` with `mutable: true` throws for a patch that replaces the root state with another value, such as the patch of a recipe that returns a new state, as the state cannot be replaced in place. v1 ignored the replacement and applied the patches after it to the replacing value, so the state stayed as it was and the value of that patch changed.
- An object that `mark` makes draftable, such as a plain object under `markSimpleObject`, keeps an own `__proto__` key, as `JSON.parse()` creates one, as a property of its copy; v1 assigned it, which replaced the prototype of the copy.
- A patch for a Map key that is an array holds the key as one path segment; v1 spread the array into the path, so applying the patch wrote to other keys.
- `apply()` uses a Map key of a patch path as it is. v1 converted it to a string first, which threw for an object without a prototype.
- Array patches record a change between `0` and `-0`, which the state already kept; in v1, applying the patches lost the sign. An element that stays `NaN` no longer yields a replace patch.
- Patches keep the holes of sparse arrays apart from `undefined` elements, in both directions. When a recipe shortens an array and lengthens it again, as `draft.length = 1; draft.length = 3` does, the patches shorten and lengthen the array as well, which leaves holes at the indices that the longer length exposes again, and the inverse patches put the removed elements back. In v1, applying the patches kept the removed elements at those indices, and applying the inverse patches left holes there. v1 also put `undefined` into the holes that an array got past its end, and where a recipe filled a hole, applying the inverse patches put `undefined` there.
- In strict mode, a nested `unsafe()` call no longer ends the access of the outer call; in v1, reading mutable data after it in the outer callback threw.
- A producer that fails after its recipe returned, for example because the recipe changed the draft and returned another value, revokes its drafts and releases its array method cache, as a recipe that throws does; v1 left them usable. This also covers errors while inspecting a returned Proxy or calling a returned Promise's `then` method, and preserves the original error.
- A draft of an array whose `Symbol.isConcatSpreadable` is false copies its elements; v1 put the whole array into the copy as its only element.

## Contributing

**Never trade correctness for performance.** Contributions that fix a bug, clarify a behavior or make everyday updates faster are welcome. For a larger change, open an [issue](https://github.com/unadlib/mutative/issues) or a [discussion](https://github.com/unadlib/mutative/discussions) first.

For an optimization, include a regression test that checks the original data, the result and any references that should stay shared. If patches are involved, verify replay in both directions. See [Correctness before timing](./BUILDING.md#correctness-before-timing) for examples and commands.

Development workflow:

- Clone the repository, and use Node.js 22 or 24 with the pnpm version that `package.json` declares.
- Run `pnpm install` to install all the dependencies.
- Run `pnpm test` to run the tests, or `pnpm test --watch` for an interactive test watcher.
- Run `pnpm format`, `pnpm lint` and `pnpm type-check` before you commit.
- Run `pnpm commit` to write a commit message in the [Conventional Commits](https://www.conventionalcommits.org/) format.
- Create a pull request.

[Building and validating Mutative](./BUILDING.md) describes the build pipeline, the package checks, the bundle size limits and the generated API reference. [The benchmark suite](./perf-testing/README.md) compares the current build with Mutative 1.3.0, Immer and hand-written reducers, and describes the regression budgets that CI checks: run `pnpm benchmark:immer:check` to validate every workload and `pnpm benchmark:immer` to measure them.

The [contributing guide](https://mutative.js.org/docs/extra-topics/contributing) also covers the docs: code examples in this README and on the website that import from `mutative` run as tests.

## License

Mutative is [MIT licensed](https://github.com/unadlib/mutative/blob/main/LICENSE).
