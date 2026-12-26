# 常见问题 (/zh/docs/extra-topics/faq)

关于 Mutative 性能、从 Immer 迁移、数组、Map 和 Set 的常见问题。

其他问题可在 [GitHub Discussions](https://github.com/unadlib/mutative/discussions) 讨论；发现缺陷请提交 [issue](https://github.com/unadlib/mutative/issues)。

## 问答 [#qa]

### Mutative 为什么性能较好？ [#why-does-mutative-have-such-good-performance]

Mutative 按需创建草稿，对同一个草稿的多次写入复用一份副本。`shift()`、`reverse()` 等操作可以直接在稠密数组的副本上移动元素。这些优化默认生效。[正确性](/zh/docs/getting-started/correctness)介绍如何验证结果，[性能](/zh/docs/getting-started/performance)对比各自默认配置与相同配置下的测量结果。

### 已经使用 Immer，可以平滑迁移吗？ [#im-already-using-immer-can-i-migrate-smoothly-to-mutative]

多数更新函数只需少量修改。先查看[迁移清单](/zh/docs/advanced-guides/migration#checklist)。如果应用依赖冻结、撤销或重做，请对照[默认配置和补丁格式](/zh/docs/extra-topics/comparison-with-immer)。

Mutative 和 Immer 都需要 `Proxy`。Android 上 React Native 的 JavaScriptCore 自 0.59 起支持，Hermes 自 0.64 起支持，见 [Hermes 的 Proxy 支持](https://reactnative.dev/blog/2021/03/12/version-0.64#hermes-with-proxy-support)。

### 能与 Redux 集成吗？ [#can-mutative-be-integrated-with-redux]

可以。接收 action 参数的[producer](/zh/docs/advanced-guides/currying) 就是 reducer；更新函数也可以返回新状态，例如用 [`rawReturn()`](/zh/docs/api-reference/rawreturn) 返回初始状态。Redux Toolkit 的 `createSlice()`、`createReducer()` 使用 Immer，其[允许配置 produce() 的 RFC](https://github.com/reduxjs/redux-toolkit/pull/3074)已提出。

### 哪些数组方法在草稿上原生执行？ [#which-array-methods-run-natively-on-drafts]

对于没有空洞的普通数组，`shift`、`unshift`、`splice` 和 `reverse` 可以直接在副本上移动元素。显式写入的 `undefined` 也算一个元素。移出原数组中可创建草稿的对象时，得到的仍是草稿。[新插入的对象和无法创建草稿的值](/zh/docs/getting-started/correctness#which-values-become-drafts)可能保留原引用。

`indexOf`、`lastIndexOf` 和 `includes` 可以原生搜索当前数组。只包含原始值的数组还支持原生 `join`，没有空洞时也支持原生 `sort`，无论是否传入比较函数。`find`、`filter` 和 `map` 等方法通过草稿访问元素，`at`、`slice`、`fill` 和 `copyWithin` 也通过代理执行。

移动稀疏数组中的元素时，Mutative 会使用代理。数组子类、有自有 `constructor` 或 `Symbol.isConcatSpreadable` 属性的数组，以及配置了自定义 `mark` 的数组也使用代理。如果转换 `fromIndex` 或 `splice` 索引等参数时可能执行用户代码，代理会处理转换，以便让操作观察到转换过程中对数组的修改。

这些优化面向存储普通数据的数组。数组索引上 getter 的调用次数或顺序可能不同，影响其副作用和返回对象的引用。开启自动冻结后，复制已冻结、密封或不可扩展的数组时，Mutative 可能读取同一个 getter 两次。

优化搜索与代理路径结果一致，按读取时返回的元素身份比较。草稿、更新函数赋入的值、不可创建草稿的对象和原始值均可找到。基础状态中可创建草稿的对象在读取时变为草稿，所以无论之前是否读过都无法按原始对象找到，除非更新函数重新赋入或插入它且不在原索引。搜索基础状态可用 [`original()`](/zh/docs/api-reference/original)，如 `original(draft.list).indexOf(item)`。搜索不会读取传入查找值的属性。

严格模式下，位于 [`unsafe()`](/zh/docs/api-reference/unsafe) 外且可能含对象的数组走代理路径，读取不可创建草稿元素时照常失败；仅通过 `typeof` 确认的原始值数组保留原生路径。原生路径移动和比较元素时不检查内部结构，而代理路径检查每个读取元素。因此，元素本身若是 Proxy，其内部方法可能被调用更少，但不会更多或在额外时机调用。例如搜索跳过一个已撤销 Proxy 元素时，不会因此抛错。

`forEach`、`map`、`filter` 和 `find` 的回调可以修改已创建草稿的元素。大数组只读扫描可使用 [`current()`](/zh/docs/api-reference/current)。

### 遍历 Map 草稿时可以修改它吗？ [#can-a-recipe-change-a-map-draft-while-iterating-over-it]

可以。删除当前条目、修改其他条目的值，与 Map 一致；Set 草稿也按 Set 方式迭代。但若 Map 草稿在首次修改或读取对象值之前开始迭代，它遍历的是基础 Map。此后删除的条目仍会被访问，值为 `undefined`；新增条目不会被访问。需要边遍历边删除其他条目时，可遍历 `Array.from(draft.keys())`，并跳过 `draft.has()` 为 false 的键。

### Set 草稿支持 `union()`、`isSubsetOf()` 等方法吗？ [#do-the-set-methods-such-as-union-and-issubsetof-work-on-set-drafts]

支持，但按草稿迭代返回的元素比较。基础状态对象在这里是草稿，因此无法与原始对象匹配，尽管 `has()` 接受原始对象。若需与基础状态对象比较，可在 `current(draft)` 上调用（未修改对象保留身份），在 `original(draft)` 上比较基础状态，或按 ID 比较，如 `[...draft].filter((item) => ids.has(item.id))`。此规则适用于 `union()`、`intersection()`、`difference()`、`symmetricDifference()`、`isSubsetOf()`、`isSupersetOf()`、`isDisjointFrom()`。

### 草稿可以作为 Map 的键吗？ [#can-a-draft-be-a-map-key]

不可以。Map 键原样保留，producer 结束时草稿被撤销，所以 Map 和引用该键的补丁都会持有已撤销草稿，读取属性会抛错。应改用 `original(draft)`、`current(draft)` 或 ID。开发构建会拒绝将草稿作为 Map 草稿 `set()` 的键。

### 支持共享引用吗？ [#does-mutative-support-shared-references]

支持，但**通向共享对象的每条路径都有独立草稿**，一条路径的修改不会自动反映到其他路径。要在结果中保留共享关系，必须显式赋值，例如 `draft.b = draft.a`。详见[共享引用](/zh/docs/extra-topics/shared-references)。

### 更新结束后可以保留草稿吗？ [#can-i-keep-a-draft-after-the-recipe-ends]

不可以。`create()` 的更新函数结束（包括失败）时会撤销草稿，之后读取会抛错。请保留 [`current(draft)`](/zh/docs/api-reference/current) 的普通值快照或最终状态。[手动 create(base)](/zh/docs/advanced-guides/currying#drafts-that-you-finalize-later) 的草稿在 `finalize()` 返回前有效，异步更新函数的草稿在 Promise 落定前有效。
