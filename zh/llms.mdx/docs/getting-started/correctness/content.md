# 正确性 (/zh/docs/getting-started/correctness)

验证一次更新是否保留了原状态、复用了未修改对象的引用，以及能否用补丁重放和撤销这次更新。

**正确性优先，默认即高速。** 任何优化都应保留文档约定的草稿行为。你可以像测试手写 reducer 一样，用断言验证这些行为。

## 移出元素后再修改 [#move-an-item-then-edit-it]

取出队首任务，标记为已完成，再放到队尾。关键在于 `shift()` 返回了什么。如果它直接返回原对象，标记任务时就会连同上一个状态一起改掉。

```ts
import { apply, create, isDraft } from 'mutative';

const base = [
  { id: 'A', done: false },
  { id: 'B', done: false },
];

const [next, patches, inverse] = create(
  base,
  (draft) => {
    const task = draft.shift()!;
    expect(isDraft(task)).toBe(true);
    task.done = true;
    draft.push(task);
  },
  { enablePatches: true }
);

expect(base[0].done).toBe(false);
expect(next).toEqual([
  { id: 'B', done: false },
  { id: 'A', done: true },
]);
expect(next[0]).toBe(base[1]);
expect(next[1]).not.toBe(base[0]);
expect(apply(base, patches)).toEqual(next);
expect(apply(next, inverse)).toEqual(base);
```

这里的 `toBe` 检查对象引用。任务 B 只移动了位置，仍然复用原引用。任务 A 的内容发生了变化，因此新状态中保存的是副本。补丁回放用 `toEqual` 检查数据是否一致，因为撤销时可能生成新的引用。

默认情况下，`create(base, recipe)` 直接返回新状态。开启[补丁](/zh/docs/advanced-guides/patches)后，才会返回示例中的三个值。[自动冻结](/zh/docs/advanced-guides/auto-freeze)是独立的可选项，用来帮助发现后续对结果的意外修改。

## 哪些值会成为草稿？ [#which-values-become-drafts]

默认配置下，移出原数组中的普通对象时，得到的是草稿。日期对象仍是原来的对象，数字也仍是数字。更新函数中新插入的对象同样保留原引用，修改它会影响外部对象。

```ts
import { create, isDraft } from 'mutative';

const date = new Date(0);
const external = { id: 'B' };
const base = [{ id: 'A' }, date, 7];

create(base, (draft) => {
  expect(isDraft(draft.shift())).toBe(true);
  expect(draft.shift()).toBe(date);
  expect(draft.shift()).toBe(7);

  draft.push(external);
  expect(draft.shift()).toBe(external);
});
```

如果对象来自状态之外，可以先改好再插入，或插入自己创建的副本。详见[草稿](/zh/docs/getting-started/concepts#drafts)。

## 如何验证性能优化 [#how-we-check-optimizations]

对于没有空洞的普通数组，Mutative 可以直接在副本上移动元素。对于 `find()` 等带回调的方法，Mutative 通过代理执行，因为回调可能读取或修改草稿。两种路径都无需安装插件。

[数组操作序列测试](https://github.com/unadlib/mutative/blob/main/test/array-methods-sequences.test.ts)从含有三个元素的数组出发，在 [17 种操作](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods-cases.ts)中连续选择三次，允许重复，覆盖全部 **4,913 种组合**。测试在一份独立的副本上用普通 JavaScript 执行每组操作，得到预期数据。

* 在启用原生优化和使用代理两种路径下运行相同的操作序列，分别使用冻结和未冻结的输入，并分别开启和关闭自动冻结。
* 检查原状态是否保持不变，并将开启和关闭补丁时的结果分别与预期数据对照。
* 对原状态应用正向补丁，对新状态应用逆向补丁，验证重放和撤销的结果。

覆盖范围限定在上述操作和初始数据内。[其他对照测试](https://github.com/unadlib/mutative/blob/main/test/array-methods-parity.test.ts)还会比较返回值和抛出的错误。[基准测试套件](/zh/docs/getting-started/performance#benchmark-suite)会在计时前用手写 reducer 核对结果。

## 回归案例 [#regression-cases]

同一个缺陷报告可以转化为两个库共用的测试。例如，[数组回归测试](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md)覆盖移出元素后再修改，以及包含嵌套草稿的数组重新排序。Immer 11.2.26 在开启和关闭数组方法插件时均通过了这些测试。我们保留这些案例以防问题再次出现。迁移时仍需注意的差异见[与 Immer 对比](/zh/docs/extra-topics/comparison-with-immer)。

## 需要留意的行为差异 [#where-behavior-differs]

* **草稿之外的值。** 新赋入的对象、日期等值仍可能与外部代码共享引用。可以直接替换这些值，或对支持的类使用[标记](/zh/docs/advanced-guides/mark)。[严格模式](/zh/docs/advanced-guides/strict-mode)有助于发现对无法创建草稿的对象的读取。
* **共享引用。** 通往同一对象的两条路径各自拥有独立草稿。如果两条路径都需要反映这次修改，请[显式赋入更新后的引用](/zh/docs/extra-topics/shared-references)。
* **数组和 Map。** 数组索引上的 getter 在[优化路径](/zh/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts)中的调用次数可能不同。如果[遍历 Map 草稿](/zh/docs/extra-topics/faq#can-a-recipe-change-a-map-draft-while-iterating-over-it)时迭代器从基础 Map 开始读取，后续仍可能访问已删除的键，并跳过新增的键。
* **包含对象的 Set。** 重放添加操作时可能生成一个新对象，逆向删除操作会因引用不同而无法匹配。实现撤销和重做前，请先阅读[包含对象的 Set](/zh/docs/advanced-guides/patches#sets-of-objects)。

## 运行检查 [#run-the-checks]

克隆[仓库](https://github.com/unadlib/mutative)后，在根目录运行数组测试和文档示例。

```sh
pnpm install --frozen-lockfile
pnpm test test/array-methods-sequences.test.ts test/array-methods-parity.test.ts
pnpm test test/immer-array-methods.test.ts test/immer-non-support.test.ts test/docs.test.ts
```

如果只想验证性能测试中各项操作的结果，可以运行 `pnpm benchmark:immer:check`，无需计时。
