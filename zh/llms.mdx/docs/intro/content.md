# 简介 (/zh/docs/intro)

使用普通 JavaScript 完成不可变更新，了解哪些数据会改变、哪些引用可以复用，以及 Mutative 如何验证性能优化。

**正确性优先，默认即高速。**

Mutative 是一个 JavaScript 不可变更新库。你可以直接赋值或调用 `push()` 等方法修改草稿。Mutative 记录这些修改，生成新状态，并复用未修改对象的引用。

从 2.0.2 升级时，请查看 [2.1.0 发布说明](/zh/docs/advanced-guides/migration-v2#mutative-210-release-notes)，了解补丁路径、更新函数返回值和数组写入的变化。

## 什么是 Mutative？ [#what-is-mutative]

React、Redux 等库通过引用比较状态，因此不能原地修改状态：每次更新都要生成新状态，复制通向每个变化位置的路径上的对象，并共享其余对象。手写展开语法时，更新代码会随嵌套深度增长；漏掉一次复制就会修改之前的状态。

例如，将状态中列表的最后一项标为完成，再添加一项。下面分别使用手写复制和 Mutative 实现：

```ts
import { create } from 'mutative';

const state = {
  list: [
    { text: 'Learn TypeScript', done: true },
    { text: 'Learn React', done: true },
    { text: 'Learn Redux', done: false },
  ],
};

// By hand, copying each level on the path to the changes:
const byHand = {
  ...state,
  list: [
    ...state.list.slice(0, 2),
    { ...state.list[2], done: true },
    { text: 'Learn Mutative', done: true },
  ],
};

// With Mutative, changing a draft:
const nextState = create(state, (draft) => {
  draft.list[2].done = true;
  draft.list.push({ text: 'Learn Mutative', done: true });
});

expect(nextState).toEqual(byHand);
// The unchanged items are shared, and the base state is unchanged.
expect(nextState.list[0]).toBe(state.list[0]);
expect(state.list[2].done).toBe(false);
```

草稿是状态的代理：更新函数首次修改某个对象时，Mutative 才复制它；新状态与原状态共享所有未修改的对象。工作原理见[核心概念](/zh/docs/getting-started/concepts)。

## 功能与优势 [#features-and-benefits]

* 用普通 JavaScript 操作对象、数组、Map 和 Set 的草稿，并[验证原状态、共享引用和补丁回放](/zh/docs/getting-started/correctness)。
* 常见数组操作在副本上原生执行，无需启用插件。查看[全部 103 项工作负载的性能](/zh/docs/getting-started/performance)。
* 按需开启[自动冻结](/zh/docs/advanced-guides/auto-freeze)，帮助发现后续对结果的意外写入。
* [补丁](/zh/docs/advanced-guides/patches)支持 JSON Patch 的 `add`、`remove` 和 `replace` 操作。设置 `pathAsArray: false` 和 `arrayLengthAssignment: false` 后，可生成符合 JSON Patch 格式的对象和数组补丁。
* 通过[标记](/zh/docs/advanced-guides/mark)决定哪些值需要草稿，或为类实例提供自定义浅拷贝函数，无需修改类定义。
* [严格模式](/zh/docs/advanced-guides/strict-mode)要求显式读取无法创建草稿的对象。
* 将 [producer](/zh/docs/advanced-guides/currying) 用作 Redux 等状态库的 reducer。更新函数也可以是异步函数。

## 设计动机 [#motivation]

**不以牺牲正确性为代价换取性能。** 优化应保留文档约定的草稿行为。例如，Mutative 可以直接在稠密数组的副本上移动元素，但用 `draft.shift()` 移出原数组中的普通对象时，拿到的仍然是草稿。修改它不会改动原对象。[正确性指南](/zh/docs/getting-started/correctness)展示了如何验证这个行为，以及草稿与普通对象有哪些差异。

Mutative 按需创建草稿，后续写入复用同一份副本。对[全部 103 项基准工作负载](/zh/docs/getting-started/performance)，按 Immer 11.2.26 与 Mutative 2.1.0 的耗时比计算，使用各自默认配置时的几何平均值为 **3.48 倍**，配置相同时为 **2.94 倍**。默认情况下只有 Immer 开启自动冻结。迁移前请了解[与 Immer 的差异](/zh/docs/extra-topics/comparison-with-immer)。

## 下一步 [#next-steps]

<Cards>
  <Card title="安装" href="/zh/docs/getting-started/installation">
    将 Mutative 添加到项目，或通过 CDN 加载。
  </Card>

  <Card title="常见用法" href="/zh/docs/getting-started/usages">
    使用 `create()` 更新对象、数组、Map 和 Set。
  </Card>

  <Card title="核心概念" href="/zh/docs/getting-started/concepts">
    了解草稿、结构共享、补丁和标记。
  </Card>

  <Card title="正确性" href="/zh/docs/getting-started/correctness">
    验证队列更新的结果，用补丁重放和撤销更新。
  </Card>

  <Card title="性能" href="/zh/docs/getting-started/performance">
    比较各自默认配置和相同配置下的结果，包括 Mutative 较慢的案例。
  </Card>

  <Card title="从 Immer 迁移" href="/zh/docs/advanced-guides/migration">
    将 Immer API 替换为对应的 Mutative API。
  </Card>
</Cards>

## 致谢 [#credits]

Mutative 的灵感来自 [Immer](https://immerjs.github.io/immer/)，它帮助许多开发者更简单地编写不可变更新。Mutative 基于同样的理念，采用不同的实现，并提供更多功能。
