# 与 Immer 对比 (/zh/docs/extra-topics/comparison-with-immer)

对比 Mutative 2.1.0 和 Immer 11.2.26 的 API、默认设置、草稿行为和补丁回放。

两个库都根据草稿中的修改生成新状态，并共享未修改的对象。[迁移](/zh/docs/advanced-guides/migration)时，请检查应用依赖的行为，包括是否冻结结果、回调拿到的元素以及补丁如何定位集合条目。本页对比 Mutative 2.1.0 和 Immer 11.2.26。

## 功能概览 [#at-a-glance]

| 行为                 | Mutative 2.1.0               | Immer 11.2.26                          |
| :----------------- | :--------------------------- | :------------------------------------- |
| 自动冻结默认值            | 关闭                           | 开启                                     |
| 配置方式               | 每次调用设置或用 `makeCreator()`     | 模块默认设置或 `Immer` 实例                     |
| Map 和 Set          | 内置支持                         | 调用 `enableMapSet()`                    |
| 数组优化               | 常用操作自动优化                     | 开启 `enableArrayMethods()` 插件           |
| 类实例                | 用 `mark` 选择                  | 用 `[immerable]` 标记                     |
| 浅拷贝                | 用 `mark` 提供复制函数              | 用 `setUseStrictShallowCopy()` 控制复制哪些属性 |
| 读取无法创建草稿的对象        | `strict` 可拒绝在 `unsafe()` 外读取 | 返回原对象                                  |
| 异步更新函数             | `await` 后仍能使用草稿              | 草稿仅在同步执行期间有效                           |
| 修改后的 Map 和 Set 子类  | 保留原有类型                       | 变成普通 Map 和 Set                         |
| 草稿上的 ES2025 Set 方法 | 支持                           | 支持                                     |
| 作为 Map 键的普通对象      | 启用自动冻结时会被冻结                  | 保持未冻结                                  |
| 生成补丁               | 每次调用设置 `enablePatches: true` | 开启 `enablePatches()` 插件                |
| 补丁路径               | 数组或 JSON Pointer 字符串         | 数组                                     |

## API [#apis]

| Immer                                                 | Mutative                                                                              |
| :---------------------------------------------------- | :------------------------------------------------------------------------------------ |
| `produce(base, recipe)`                               | `create(base, recipe)`                                                                |
| `produce(recipe)`，柯里化 producer                        | `create(recipe)`                                                                      |
| `produceWithPatches()`，或传给 `produce()` 的补丁监听器         | `create(base, recipe, { enablePatches: true })`，返回 `[state, patches, inversePatches]` |
| `applyPatches(state, patches)`                        | `apply(state, patches)`                                                               |
| `createDraft(base)` 和 `finishDraft(draft)`            | `const [draft, finalize] = create(base)` 和 `finalize()`                               |
| `current()`、`original()`、`isDraft()`、`isDraftable()`  | 同名函数，`isDraftable()` 还接受 `{ mark }`                                                   |
| `castDraft()`、`castImmutable()`                       | 同名函数，另有 `castMutable()`                                                               |
| `nothing`，用于返回 `undefined`                            | `rawReturn(undefined)`                                                                |
| 类上的 `[immerable]: true`                               | `mark` 选项或 `markSimpleObject()`                                                       |
| `freeze(value, deep)`                                 | 无对应导出；用 `enableAutoFreeze` 冻结结果                                                       |
| `setAutoFreeze()`                                     | 每次调用的 `enableAutoFreeze` 选项                                                           |
| `new Immer(config)`                                   | `makeCreator(options)` 返回带默认选项的 `create()`                                            |
| `enableMapSet()`、`enablePatches()`                    | 无需调用                                                                                  |
| `enableArrayMethods()`                                | 内置常用数组操作优化                                                                            |
| `setUseStrictShallowCopy()`、`setUseStrictIteration()` | 无对应设置，见[标记](#defaults-and-configuration)                                              |
| 无对应 API                                               | `unsafe()`，用于严格模式下显式读取                                                                |

## 默认值与配置 [#defaults-and-configuration]

* **自动冻结**在 Immer 中默认开启，在 Mutative 中通过 `enableAutoFreeze: true` 开启。两者的冻结范围也有差异。例如，Mutative 还会冻结作为 Map 键的普通对象，Immer 会保留这些键的可变性。详见[冻结范围](/zh/docs/advanced-guides/auto-freeze#what-is-frozen)。
* **每次调用独立选项**。Mutative 的 `create()` 和 `apply()` 接收独立选项，`makeCreator()` 可设置共用的默认值。Immer 提供 `setAutoFreeze()` 等模块设置，也可以用 `new Immer(config)` 单独配置实例。使用 Map 和 Set、生成补丁分别需要启用 `enableMapSet()` 和 `enablePatches()` 插件。
* **标记**：`mark` 决定如何创建草稿：无需修改类定义即可支持实例，而 Immer 要求 `[immerable]`；也可保持值可变以原地修改，或返回自定义复制函数。Mutative 对已标记实例复制全部自有属性，包括不可枚举属性，类似 Immer 的 `setUseStrictShallowCopy('class_only')`；但对可枚举、可写、可配置属性使用赋值，类似 Immer 默认复制。因此遮蔽类 setter 的自有属性会触发它，详见[复制已标记的实例](/zh/docs/advanced-guides/mark#copying-marked-instances)。两者对普通对象都只复制可枚举属性，并将 getter 读取为值。另见[标记](/zh/docs/advanced-guides/mark)。
* **严格模式**：`strict: true` 时，读取可能绕过草稿被修改的值（如未标记类实例）必须放在 `unsafe()` 内，否则抛错。Immer 没有对应模式，详见[严格模式](/zh/docs/advanced-guides/strict-mode)。

## 草稿 [#drafts]

* **Map 和 Set 子类**在草稿和结果中保留类型及方法；Immer 的结果为普通 Map 和 Set。
* **ES2025 Set 方法**在两个库的 Set 草稿上均可用。Mutative 按[迭代草稿时返回的对象](/zh/docs/extra-topics/faq#do-the-set-methods-such-as-union-and-issubsetof-work-on-set-drafts)比较元素。Immer 11.2.26 在比较前将草稿还原为原始对象。
* **异步更新函数**使 `create()` 返回结果 Promise，草稿在 Promise 落定前有效，见 [create()](/zh/docs/api-reference/create)。Immer 11 会因修改草稿同时返回 Promise 而抛错。
* **嵌套 `create()` 接收草稿**时，会复制其当前状态，而 Immer 的 `produce()` 直接代理草稿，见[在草稿上调用 create()](/zh/docs/api-reference/create#create-on-a-draft)。
* **返回值**：两者都支持用返回值替换状态，也都拒绝同时修改草稿并返回其他值。`rawReturn()` 像 Immer 的 `nothing` 一样支持返回 `undefined`，还可跳过返回值中的草稿搜索，见 [rawReturn()](/zh/docs/api-reference/rawreturn)。
* **数组方法**：`shift()`、`unshift()`、`splice()`、`reverse()` 可在没有空洞的普通数组副本上移动元素，`indexOf()`、`lastIndexOf()`、`includes()` 原生搜索，行为边界见[常见问题](/zh/docs/extra-topics/faq#which-array-methods-run-natively-on-drafts)。Immer 默认通过代理执行，需显式开启 `enableArrayMethods()`。插件会将原始元素传给优化过的回调，`splice` 仍通过代理执行。
* **共有行为**：共享对象的每条路径有独立草稿，见[共享引用](/zh/docs/extra-topics/shared-references)。未标记也无 `[immerable]` 的类实例不创建草稿，修改它会改变基础状态。`current()`、`original()` 对非草稿抛错。Map 草稿在首次修改前开始的迭代会遍历基础 Map，见[常见问题](/zh/docs/extra-topics/faq#can-a-recipe-change-a-map-draft-while-iterating-over-it)。

## 补丁 [#patches]

两者对多数修改生成相同操作、路径和值；嵌套草稿的补丁先于父级；补丁值引用下一个状态的对象，并随状态冻结。以下场景存在差异，生成与应用细节见[补丁行为](/zh/docs/advanced-guides/patches#patch-behavior)。

* **缩短数组**：Mutative 默认以 `replace` 修改 `length`，适用于 `pop()`、`list.length = 0` 的正向补丁，以及 `push()`、插入型 `splice()` 的逆向补丁。Immer 逐索引生成 `remove`。Mutative 设置 `enablePatches: { arrayLengthAssignment: false }` 后采用相同方式。
* **修改 Set 元素**：只修改对象、不增删元素时，Mutative 按元素位置生成内部 `replace`，Immer 删除旧对象并添加新对象。一旦增删元素，两者都按值携带已修改元素。
* **字符串路径**：Mutative 的 `enablePatches: { pathAsArray: false }` 生成 JSON Patch 要求的 JSON Pointer 字符串；Immer 始终使用数组。字符串无法表示非字符串 Map 键或 symbol 键。
* **以对象为键的 Map 条目**：Immer 11.2.26 生成的嵌套补丁路径保留了对象键，但 `applyPatches()` 在回放时会将其转换为字符串，导致 `path doesn't resolve` 错误。Mutative 的 `apply()` 可双向重放这些补丁。
* **应用选项**：`apply()` 支持 `enableAutoFreeze`、`strict` 和 `mark`，或用 `mutable: true` 原地修改并返回 `undefined`。
* **共有行为**：两者均原地修改传入草稿、应用前复制补丁值、接受数组追加索引 `-`，并拒绝 `move`、`copy`、`test` 及经过 `__proto__`、`constructor` 的路径。由于复制补丁值，向 Set 添加的对象是副本，逆向补丁无法删除它，所以重做后撤销会留下对象。两者都在末尾添加元素，Set 顺序可能改变，详见[包含对象的 Set](/zh/docs/advanced-guides/patches#sets-of-objects)。

## 回归测试与现存差异 [#immer-behaviors-that-mutative-handles]

[兼容性测试](https://github.com/unadlib/mutative/blob/main/test/immer-non-support.test.ts)记录当前仍存在的差异，例如以对象为键的 Map 的补丁回放。已经修复的问题也会保留对应的回归测试。例如，Immer 11.2.26 在开启和关闭插件时都通过了[数组回归测试](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md)，包括修改移出的对象后重新插入，以及移动嵌套草稿后重排。[正确性指南](/zh/docs/getting-started/correctness)说明了如何用独立的参考实现验证 Mutative，以及草稿行为有哪些边界。

## Mutative 与 Immer 的性能 [#mutative-vs-immer-performance]

主对比关闭了 Immer 的数组方法插件。在全部 103 项工作负载中，按 Immer 与 Mutative 的耗时比计算，各自使用默认配置时的几何平均值为 **3.48 倍**，配置相同时为 **2.94 倍**。默认情况下仅 Immer 自动冻结，两者均关闭补丁。

| 配置          | Mutative 更快 | 差距在 5% 以内 | Immer 更快 | 耗时比中位数 |
| ----------- | ----------: | --------: | -------: | -----: |
| 各自默认配置      |         131 |        18 |       16 |  1.66x |
| 自动冻结与补丁配置相同 |         450 |       109 |       89 |  1.35x |

按同一工作负载和规模配对，使用各自默认配置时有 165 组可比结果，配置相同时有 648 组。[性能页](/zh/docs/getting-started/performance)还展示了选定的 83 项工作负载，排除了排序、使用 `find` 或 `findIndex` 的更新函数和整体替换状态。

[单独的插件基准](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods)只读取回调参数。单独开启 Immer 的 `enableArrayMethods()` 插件后，Immer 在 328 组中有 141 组更快。Immer 与 Mutative 耗时比的几何平均值为 1.46 倍。关闭自动冻结和补丁时，对 100 行嵌套数据排序，Immer 耗时 6.43 µs，Mutative 耗时 95.0 µs。

Immer 11.0.0 在 [immerjs/immer#1183](https://github.com/immerjs/immer/pull/1183) 中移植了 Mutative 的最终处理回调机制，替代递归遍历草稿树。本次测量使用的 Immer 11.2.26 已包含该改进。

[完整报告](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md)包含全部工作负载、较慢的案例和复现命令。
