# FAQ (/docs/extra-topics/faq)

Answers to common questions about Mutative, its performance, migration from Immer, arrays, Maps and Sets.

For other questions, start a thread in [GitHub Discussions](https://github.com/unadlib/mutative/discussions), or open an [issue](https://github.com/unadlib/mutative/issues) for a bug.

## Q\&A [#qa]

### Why does Mutative have such good performance? [#why-does-mutative-have-such-good-performance]

Mutative creates drafts on demand and reuses a single copy for repeated writes to a draft. Operations such as `shift()` and `reverse()` can move elements directly on a copy of a dense array. These optimizations are on by default. [Correctness](/docs/getting-started/correctness) shows how we check the results. [Performance](/docs/getting-started/performance) compares both default and matched settings.

### I'm already using Immer, can I migrate smoothly to Mutative? [#im-already-using-immer-can-i-migrate-smoothly-to-mutative]

Most recipes need few changes. Start with the [migration checklist](/docs/advanced-guides/migration#checklist). Compare the [defaults and patch formats](/docs/extra-topics/comparison-with-immer) if your code relies on freezing, undo or redo.

Mutative, like Immer, needs `Proxy`. On Android, React Native supports it since version 0.59 with JavaScriptCore and since version 0.64 with [Hermes](https://reactnative.dev/blog/2021/03/12/version-0.64#hermes-with-proxy-support).

### Can Mutative be integrated with Redux? [#can-mutative-be-integrated-with-redux]

Yes. A [producer](/docs/advanced-guides/currying) with an action argument is a reducer, and a recipe can return a new state, for example the initial state with [`rawReturn()`](/docs/api-reference/rawreturn). Redux Toolkit drafts state with Immer in `createSlice()` and `createReducer()`, and an RFC to make its [`produce()` configurable](https://github.com/reduxjs/redux-toolkit/pull/3074) is open.

### Which array methods run natively on drafts? [#which-array-methods-run-natively-on-drafts]

For a plain array with no holes, `shift`, `unshift`, `splice` and `reverse` can move elements directly on a copy. An explicit `undefined` counts as an element. Removing a draftable object from the base array still returns a draft. [Newly inserted objects and non-draftable values](/docs/getting-started/correctness#which-values-become-drafts) can keep their original references.

`indexOf`, `lastIndexOf` and `includes` can search the current array natively. Arrays of primitives also support native `join` and, when dense, `sort` with or without a comparator. Methods such as `find`, `filter` and `map` visit elements through the draft. So do `at`, `slice`, `fill` and `copyWithin`.

Mutative uses the proxy for moves on sparse arrays, for array subclasses, for arrays with an own `constructor` or `Symbol.isConcatSpreadable`, and when a custom `mark` is present. If converting an argument such as `fromIndex` or a `splice` index can run user code, the proxy handles that conversion so the operation observes any changes to the array.

The optimizations target data arrays. A getter on an array index may run a different number of times or in a different order, affecting its side effects and the identity of objects it returns. With auto-freeze, Mutative may read a getter twice when copying a frozen, sealed or non-extensible array.

Optimized searches give the same results as the proxy path, comparing elements as a read returns them. Drafts, values assigned in the recipe, non-draftable objects and primitives are found. A draftable object of the base state is drafted when it is read, so its original reference is never found, whether or not it was read before, unless the recipe assigned or inserted it and it is not at its original index; use [`original()`](/docs/api-reference/original) to search the base state, for example `original(draft.list).indexOf(item)`. The search never reads a property of the value it is given.

In strict mode, outside [`unsafe()`](/docs/api-reference/unsafe), optimized calls on an array that may hold objects take the proxy path unchanged, so reading a non-draftable element fails exactly as it always did; arrays of primitives, recognized with `typeof` alone, keep the native paths. Elements are moved and compared without being inspected, while the proxy path inspects each element it reads. An element that is itself a Proxy may therefore see fewer calls to its internal methods on the native paths, never more and never at other times; a revoked Proxy element that a search passes over, for example, does not throw there.

Callbacks in `forEach`, `map`, `filter` and `find` can edit drafted elements. Use [`current()`](/docs/api-reference/current) for read-only scans of large arrays.

### Can a recipe change a Map draft while iterating over it? [#can-a-recipe-change-a-map-draft-while-iterating-over-it]

Yes. Deleting the entry being visited and changing the values of other entries work as on a Map, and Set drafts iterate like Sets. One difference remains: an iteration over a Map draft that starts before the recipe has changed that Map, or read an object value from it, walks the entries of the base Map. An entry that the recipe deletes later in such an iteration is still visited, with `undefined` as its value, and an entry that it adds is not visited. To delete other entries while iterating, iterate over `Array.from(draft.keys())` and skip the keys for which `draft.has()` returns false.

### Do the Set methods such as `union()` and `isSubsetOf()` work on Set drafts? [#do-the-set-methods-such-as-union-and-issubsetof-work-on-set-drafts]

Yes, but they compare elements as iterating the draft returns them. An object of the base state is a draft there, so these methods do not match it with the original object, although `has()` accepts the original object. To compare a Set draft with objects of the base state, call the method on `current(draft)`, in which unchanged objects keep their identity, or on `original(draft)` for the base state, or compare ids, for example `[...draft].filter((item) => ids.has(item.id))`. This applies to `union()`, `intersection()`, `difference()`, `symmetricDifference()`, `isSubsetOf()`, `isSupersetOf()` and `isDisjointFrom()`.

### Can a draft be a Map key? [#can-a-draft-be-a-map-key]

No. Map keys are used as they are, and a draft is revoked when its producer ends, so a Map that kept a draft as a key, and the patches that name that key, would hold a revoked draft, whose properties throw when they are read. Use `original(draft)`, `current(draft)` or an id as the key. Development builds throw when a recipe passes a draft to the `set()` method of a Map draft.

### Does Mutative support shared references? [#does-mutative-support-shared-references]

Yes, Mutative supports shared references, but **each path to a shared object gets its own independent draft**. Modifications to one path do not automatically reflect in others. If you want to preserve shared references in the result, you must explicitly assign them (e.g., `draft.b = draft.a`). [Read more details](/docs/extra-topics/shared-references).

### Can I keep a draft after the recipe ends? [#can-i-keep-a-draft-after-the-recipe-ends]

No. Mutative revokes the drafts of a `create()` call when its recipe ends, also when it fails, so reading a draft afterwards throws. Keep [`current(draft)`](/docs/api-reference/current), a snapshot of plain values, or the next state instead. A draft of a [manual `create(base)`](/docs/advanced-guides/currying#drafts-that-you-finalize-later) lives until `finalize()` returns, and the draft of an async recipe until its Promise settles.
