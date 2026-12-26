# 性能建议 (/zh/docs/advanced-guides/performance-tips)

避免不必要的草稿、搜索、复制、冻结与补丁开销。

先用普通的草稿操作实现更新。Mutative 默认就会优化常见数组操作。定位到性能瓶颈后，在改写更新函数前后都要[核对应用依赖的数据和对象引用](/zh/docs/getting-started/correctness)。以下耗时来自 [Node.js 24 上的生产构建测试](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md)。

## 在快照中搜索大数组 [#search-large-arrays-in-a-snapshot]

当原数组存放普通对象时，`draft.list.find()` 会为每个访问到的对象创建草稿。可搜索由普通值组成的 [`current(draft.list)`](/zh/docs/api-reference/current#searching-a-large-array)，再通过草稿修改匹配项：

```ts
import { create, current } from 'mutative';

const baseState = {
  list: Array.from({ length: 10_000 }, (_, id) => ({ id, done: false })),
};

const state = create(baseState, (draft) => {
  const index = current(draft.list).findIndex((item) => item.id === 9_999);
  draft.list[index].done = true;
});

expect(state.list[9_999].done).toBe(true);
```

在 10,000 行中先更新第一行，再查找并更新最后一行，使用快照耗时 182 µs，通过草稿搜索则为 2,046 µs。连续搜索应复用同一份快照，因为每次 `current()` 都会重新复制草稿中已修改的部分。若只需读取未代理的基础状态，可用 [`original()`](/zh/docs/api-reference/original)。

## 用 `rawReturn()` 返回新状态 [#return-new-states-with-rawreturn]

普通更新直接修改草稿。需要整体替换状态时，若替换值不含草稿，可用 [`rawReturn()`](/zh/docs/api-reference/rawreturn)。关闭自动冻结时，普通返回含 10,000 行预先构建数据的状态耗时 1,552 µs，使用 `rawReturn()` 为 0.19 µs。普通返回值可以包含草稿，Mutative 会在生成下一个状态前将其解析为对应的值。[整体替换状态的性能对比](/zh/docs/api-reference/rawreturn#performance-compared-with-immer)说明了预冻结数据和新建数据的差别。

## 使用数组方法移动元素 [#let-array-methods-move-elements]

`shift()`、`unshift()`、`splice()` 和 `reverse()` 可在没有空洞的普通数组副本上原生执行。逐个移动元素的循环会让每个元素经过草稿代理。用 `shift()` 删除 10,000 行中的第一行耗时 7.33 µs，关闭数组方法插件的 Immer 为 6,629 µs。详见[哪些数组方法原生执行](/zh/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts)。

## 将相关修改合并为一次更新 [#make-one-update-for-related-changes]

每次 `create()` 都会复制从根节点到变化位置的路径上的对象。把多个修改放进同一个更新函数，共享父对象只复制一次；每个修改单独调用则会重复复制。应将同一 action 或事件的修改合并处理。

## 按需开启功能 [#turn-on-what-you-need]

* **自动冻结** 会冻结最终状态中的改动。在 1,000 个属性的对象中插入一个属性，关闭自动冻结耗时 52.0 µs，开启时耗时 61.1 µs。此处重复使用已冻结的输入。首次更新外部冻结的大对象或数组需要额外检查。详见[自动冻结](/zh/docs/advanced-guides/auto-freeze)。
* **补丁** 的开销取决于修改的路径数。在 10,000 行的测试中追加一行并插入一个属性，关闭补丁耗时 61.2 µs，开启时为 60.7 µs。删除第一行会为每个移动的索引生成补丁，耗时 382 µs。除非需要 JSON Patch 格式，建议保留默认的 `arrayLengthAssignment: true`。缩短数组时，一次 `replace` 修改 `length` 比按索引逐个 `remove` 开销小。
* **严格模式**检查读取的每个值。对于可能含对象的数组，数组方法和 `current()` 都会经过草稿。建议仅在开发环境开启，详见[严格模式](/zh/docs/advanced-guides/strict-mode)。

## 避免为大型只读数据创建草稿 [#keep-large-data-out-of-drafts]

只读不改的数据（如大型查询表）也会在更新函数读取时逐个创建草稿。可用 `original()` 读取，或放在状态之外。让[标记](/zh/docs/advanced-guides/mark)返回 `'mutable'` 也能完全跳过草稿处理，但此后对该值的修改就是原地修改。
