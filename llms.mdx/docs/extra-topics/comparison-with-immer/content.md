# Comparison with Immer (/docs/extra-topics/comparison-with-immer)

Compare the APIs, defaults, draft behavior and patch replay of Mutative 2.1.0 and Immer 11.2.26.

Both libraries produce a new state from edits to a draft and share unchanged objects. When [migrating](/docs/advanced-guides/migration), check what your code depends on, including freezing, how callbacks see elements, and how patches identify collection entries. The comparisons here use Mutative 2.1.0 and Immer 11.2.26.

## At a glance [#at-a-glance]

| Behavior                       | Mutative 2.1.0                               | Immer 11.2.26                                                    |
| :----------------------------- | :------------------------------------------- | :--------------------------------------------------------------- |
| Auto-freeze by default         | Off                                          | On                                                               |
| Configuration                  | Per call or `makeCreator()`                  | Module defaults or an `Immer` instance                           |
| Maps and Sets                  | Built in                                     | `enableMapSet()`                                                 |
| Array optimizations            | Automatic for common operations              | `enableArrayMethods()` plugin                                    |
| Class instances                | Choose with `mark`                           | Mark with `[immerable]`                                          |
| Shallow copies                 | Custom copy function via `mark`              | `setUseStrictShallowCopy()` controls which properties are copied |
| Reads of non-draftable objects | `strict` can reject reads outside `unsafe()` | Returns the object                                               |
| Async recipes                  | Draft remains usable across `await`          | Synchronous drafts only                                          |
| Updated Map and Set subclasses | Keep their class                             | Become plain Maps and Sets                                       |
| ES2025 Set methods on drafts   | Supported                                    | Supported                                                        |
| Plain objects used as Map keys | Frozen with auto-freeze                      | Left unfrozen                                                    |
| Patch generation               | `enablePatches: true` per call               | `enablePatches()` plugin                                         |
| Patch paths                    | Arrays or JSON Pointer strings               | Arrays                                                           |

## APIs [#apis]

| Immer                                                             | Mutative                                                                                          |
| :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| `produce(base, recipe)`                                           | `create(base, recipe)`                                                                            |
| `produce(recipe)`, a curried producer                             | `create(recipe)`                                                                                  |
| `produceWithPatches()`, or a patch listener passed to `produce()` | `create(base, recipe, { enablePatches: true })`, which returns `[state, patches, inversePatches]` |
| `applyPatches(state, patches)`                                    | `apply(state, patches)`                                                                           |
| `createDraft(base)` and `finishDraft(draft)`                      | `const [draft, finalize] = create(base)` and `finalize()`                                         |
| `current()`, `original()`, `isDraft()`, `isDraftable()`           | The same functions; `isDraftable()` also takes `{ mark }`                                         |
| `castDraft()`, `castImmutable()`                                  | The same functions, and `castMutable()`                                                           |
| `nothing`, to return `undefined`                                  | `rawReturn(undefined)`                                                                            |
| `[immerable]: true` on a class                                    | The `mark` option, or `markSimpleObject()`                                                        |
| `freeze(value, deep)`                                             | No export; `enableAutoFreeze` freezes results                                                     |
| `setAutoFreeze()`                                                 | The `enableAutoFreeze` option of each call                                                        |
| `new Immer(config)`                                               | `makeCreator(options)`, which returns a `create()` with these options                             |
| `enableMapSet()`, `enablePatches()`                               | Not needed                                                                                        |
| `enableArrayMethods()`                                            | Built-in optimizations for common array operations                                                |
| `setUseStrictShallowCopy()`, `setUseStrictIteration()`            | No settings; see [Marking](#defaults-and-configuration)                                           |
| No counterpart                                                    | `unsafe()`, for reads in strict mode                                                              |

## Defaults and configuration [#defaults-and-configuration]

* **Auto-freeze.** Immer enables it by default. Mutative opts in with `enableAutoFreeze: true`. For example, Mutative also freezes plain object keys in a Map, while Immer leaves those keys unfrozen. See [what gets frozen](/docs/advanced-guides/auto-freeze#what-is-frozen) for the limits of this option.
* **Options per call.** Mutative takes options on each `create()` or `apply()` call. Use `makeCreator()` for shared defaults. Immer offers module settings such as `setAutoFreeze()` and separate instances via `new Immer(config)`. Its Map and Set support and patch generation require the `enableMapSet()` and `enablePatches()` plugins respectively.
* **Marking.** A `mark` function decides how values are drafted: it can make class instances draftable without changing their class, where Immer requires an `[immerable]` property on it, keep values mutable so that the recipe changes them in place, or return a function that copies a value. Mutative copies a class instance that a mark makes draftable with all its own properties, non-enumerable ones included, as Immer does with `setUseStrictShallowCopy('class_only')`, but assigns those that are enumerable, writable and configurable, as Immer's default copy does, so an own property that shadows a setter of the class runs it; see [Copying marked instances](/docs/advanced-guides/mark#copying-marked-instances). Both copy only the enumerable properties of plain objects and read their getters as values. See [mark](/docs/advanced-guides/mark).
* **Strict mode.** With `strict: true`, reading a value that the recipe could change without a draft, such as a class instance that is not marked, throws unless the read happens inside `unsafe()`. Immer has no such mode. See [strict mode](/docs/advanced-guides/strict-mode).

## Drafts [#drafts]

* **Map and Set subclasses** keep their class and its methods, in drafts and in the next state. Immer's next state holds plain Maps and Sets instead.
* **ES2025 Set methods** work on Set drafts in both libraries. Mutative compares the objects [returned by iteration](/docs/extra-topics/faq#do-the-set-methods-such-as-union-and-issubsetof-work-on-set-drafts). Immer 11.2.26 maps drafts to their originals before comparing them.
* **Async recipes** make `create()` return a Promise of the result, and the draft stays usable until the Promise settles; see [create()](/docs/api-reference/create). Immer 11 throws, because the returned Promise counts as a new value while the recipe changed the draft.
* **A draft passed to a nested `create()`** is copied, where Immer's `produce()` drafts the draft itself; see [create() on a draft](/docs/api-reference/create#create-on-a-draft).
* **Returned values.** Both replace the state with a value that the recipe returns, and both throw when the recipe also changed the draft. `rawReturn()` returns `undefined`, as Immer's `nothing` does, and also returns a value without searching it for drafts; see [rawReturn()](/docs/api-reference/rawreturn).
* **Array methods.** `shift()`, `unshift()`, `splice()` and `reverse()` can move elements on a copy of a dense, plain array, and `indexOf()`, `lastIndexOf()` and `includes()` search it natively, under the contract that the [FAQ](/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts) describes. Immer runs them through the proxy unless its opt-in `enableArrayMethods()` plugin is enabled. The plugin passes base elements to optimized callbacks and still uses the proxy for `splice`.
* **Alike in both.** Each path to a shared object gets its own draft; see [shared references](/docs/extra-topics/shared-references). A class instance that is neither marked nor `[immerable]` is not drafted, so a recipe that changes it changes the base state. `current()` and `original()` throw for values that are not drafts. An iteration over a Map draft that starts before the recipe changes the Map walks the base Map, in both libraries; see the [FAQ](/docs/extra-topics/faq#can-a-recipe-change-a-map-draft-while-iterating-over-it).

## Patches [#patches]

Both libraries emit the same patches for most changes: the same operations, paths and values, the patches of nested drafts before those of their parents, and values that are the objects of the next state, frozen with it when freezing is on. They differ in the following cases; [Patches](/docs/advanced-guides/patches#patch-behavior) describes how Mutative generates and applies them.

* **Arrays that get shorter.** By default, Mutative records a shorter array with a `replace` patch of its `length`, as in the patches of `pop()` and `list.length = 0` and in the inverse patches of `push()` and of a `splice()` that inserts, while Immer removes each index with a `remove` patch. With `enablePatches: { arrayLengthAssignment: false }`, Mutative emits the same `remove` patches as Immer.
* **Changed items of a Set.** When a recipe changes objects in a Set without adding or removing items, Mutative emits a `replace` patch under the position of each changed item, while Immer removes the old object and adds the new one. Once the recipe adds or removes items, both carry the changed items by value.
* **String paths.** With `enablePatches: { pathAsArray: false }`, Mutative emits paths as JSON Pointer strings, as JSON Patch requires, while Immer's paths are always arrays. A string path cannot name a Map key that is not a string, or a symbol key.
* **Map entries keyed by objects.** Immer 11.2.26 includes the object key in a nested patch path. Its `applyPatches()` converts the key to a string during replay and throws `path doesn't resolve`. Mutative's `apply()` preserves key identity and replays these patches in both directions.
* **Applying patches.** `apply()` takes the `enableAutoFreeze`, `strict` and `mark` options, or `mutable: true` to change the state in place and return `undefined`.
* **Alike in both.** `apply()` and `applyPatches()` change a draft in place, copy patch values before applying them, accept `-` as the index that appends to an array, and reject `move`, `copy` and `test` operations and paths through `__proto__` or `constructor`. As they copy patch values, an object that patches add to a Set is a copy, which the inverse patches cannot remove, so an undo after a redo leaves it in the Set in both libraries, and both append the elements that patches add, so such a Set can hold its elements in another order; see [Sets of objects](/docs/advanced-guides/patches#sets-of-objects).

## Regression tests and current differences [#immer-behaviors-that-mutative-handles]

The [compatibility tests](https://github.com/unadlib/mutative/blob/main/test/immer-non-support.test.ts) record current differences such as patch replay for object-keyed Maps. We also retain tests for resolved issues. For example, Immer 11.2.26 passes the [array regression tests](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md) for editing and reinserting removed objects and reordering nested drafts, with its plugin on and off. The [correctness guide](/docs/getting-started/correctness) explains how we compare Mutative with an independent reference and where draft behavior has limits.

## Mutative vs Immer Performance [#mutative-vs-immer-performance]

Across all 103 workloads with Immer’s array-method plugin off, the geometric mean of Immer time divided by Mutative time was **3.48x** with each library’s defaults and **2.94x** with matched settings. By default, only Immer auto-freezes and neither generates patches.

| Settings                        | Mutative faster | Within 5% | Immer faster | Median ratio |
| ------------------------------- | --------------: | --------: | -----------: | -----------: |
| Each library’s defaults         |             131 |        18 |           16 |        1.66x |
| Matched auto-freeze and patches |             450 |       109 |           89 |        1.35x |

The suite yielded 165 comparable cases with the defaults and 648 with matched settings. Each case pairs the same workload and size for both libraries. [Performance](/docs/getting-started/performance) also shows a subset of 83 workloads that omits sorting, recipes using `find` or `findIndex`, and whole-state replacements.

The [separate plugin benchmark](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods) only reads callback arguments. With Immer's optional `enableArrayMethods()` plugin, Immer was faster in 141 of 328 cases. The geometric mean of the Immer/Mutative time ratios was 1.46x. Sorting 100 nested rows with auto-freeze and patches off took 6.43 µs in Immer and 95.0 µs in Mutative.

Immer 11.0.0 ported the finalization callbacks of Mutative, which replace a recursive traversal of the draft tree, in [immerjs/immer#1183](https://github.com/immerjs/immer/pull/1183). Immer 11.2.26, which these measurements use, includes them.

The [full report](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md) includes all workloads, slower cases and the commands to reproduce the measurements.
