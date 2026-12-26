# 性能 (/zh/docs/getting-started/performance)

对比全部 103 项工作负载或选定的 83 项，查看单项耗时，并了解如何复现测量结果。

在全部 103 项工作负载中，按 Immer 11.2.26 与 Mutative 2.1.0 的耗时比计算，各自使用默认配置时的几何平均值为 **3.48 倍**，配置相同时为 **2.94 倍**，中位数分别为 1.66 倍和 1.35 倍。较大的差距主要出现在大数组元素移动中。

## 基准测试套件 [#benchmark-suite]

[基准测试套件](https://github.com/unadlib/mutative/tree/main/perf-testing)在计时前用手写 reducer 核对每个测量案例的结果。开启补丁时，还会验证正向和逆向回放。可运行的示例见[正确性](/zh/docs/getting-started/correctness)。

每个案例对应一组工作负载、输入规模和配置。只统计两个库均有可比结果的案例。例如，[两项稀疏数组场景](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#scope-and-method)在开启自动冻结或补丁生成时没有纳入 Immer 对比。

## Mutative 与 Immer 对比 [#mutative-vs-immer]

测试使用 Mutative 2.1.0（[`b7e0989f`](https://github.com/unadlib/mutative/commit/b7e0989f800a8f51329e53ac97b8c2c0f67986f1)）和 Immer 11.2.26 的生产构建，关闭 Immer 的 `enableArrayMethods()`。默认配置下只有 Immer 开启自动冻结，两者均关闭补丁。相同配置指两者的自动冻结和补丁设置一致。开启自动冻结时，输入和预先构建的载荷均提前冻结。

<PerformanceOverview />

全部工作负载在各自默认配置下共 165 组可比结果，Mutative 在 131 组中更快，18 组差距在 5% 以内，16 组更慢。相同配置下共 648 组，Mutative 在 450 组中更快，109 组差距在 5% 以内，89 组更慢。

[选定的 83 项工作负载](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#selected-workloads)排除了排序、使用 `find` 或 `findIndex` 的更新函数和整体替换状态。在这个子集中，各自使用默认配置时的耗时比几何平均值为 **4.78 倍**，配置相同时为 **3.3 倍**。[完整结果](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#full-benchmark-results)包含这些被排除的案例。

### Immer 更快的场景 [#where-immer-was-faster]

在相同配置的 44 组读取测试中，27 组差距在 5% 以内，17 组 Immer 更快。返回 10,000 行预先构建的数据时，Immer 在默认配置下跳过已冻结的数据，耗时 0.35 µs。Mutative 在未冻结的数据中搜索草稿，耗时 1.55 ms。确认返回值不含草稿时，可用 [`rawReturn()`](/zh/docs/api-reference/rawreturn#performance-compared-with-immer) 跳过搜索，耗时 0.19 µs。

### 各项工作负载 [#individual-workloads]

下表单位为单次工作负载的微秒数，取 Apple M1 Max、Node.js 24.16.0 环境下三次独立进程测试的中位数。所有列均关闭补丁。Mutative、第一列 Immer 和手写 reducer 关闭自动冻结，第二列 Immer 使用默认的自动冻结设置。

| 工作负载                 |     行数 | Mutative | Immer | Immer，自动冻结 |  手写实现 |
| -------------------- | -----: | -------: | ----: | ---------: | ----: |
| 更新小对象的一个字段           |      — |     0.47 |  0.56 |       0.82 |  0.02 |
| 200 次 RTK Query 风格更新 |      — |      997 | 1,045 |      1,274 |   362 |
| 按索引读取每一行             | 10,000 |    4,940 | 5,055 |      5,166 |  50.4 |
| 删除第一行                | 10,000 |     7.33 | 6,629 |      6,886 |  1.47 |
| 更新每一行                | 10,000 |    6,767 | 7,939 |     10,995 |   207 |
| 更新 10,000 条记录中的一条    | 10,000 |    1,191 | 2,182 |      2,314 | 2,178 |
| 向含 1,000 个属性的对象插入属性  |      — |     52.0 |   156 |        160 |   131 |
| 更新 Map 中的值           | 10,000 |      542 |   542 |        548 |   540 |
| 向 Set 添加一个数字         | 10,000 |     35.5 |   928 |        993 |  68.2 |
| 更新类实例                | 10,000 |     3.02 |  2.87 |       3.42 |  1.50 |
| 更新十层嵌套的值             |      — |     2.65 |  4.00 |       5.35 |  0.76 |
| 对 10% 的行应用补丁         | 10,000 |      757 |   991 |      1,249 |     — |
| 赋入预先构建的数组            | 10,000 |     0.31 |  0.35 |       0.55 |  0.02 |
| 新建并赋入数组              | 10,000 |      220 |   219 |      2,278 |   189 |
| 返回 `draft.filter()`  | 10,000 |    2,898 | 2,392 |      2,544 |  79.9 |

## 大数组 [#large-arrays]

在 1,000 行和 10,000 行的选定工作负载中，配置相同的测试共 200 组，Mutative 在 151 组中更快，30 组差距在 5% 以内，19 组更慢。Immer 与 Mutative 耗时比的几何平均值为 4.45 倍。

<ArrayScalingChart />

| 自动冻结 | 补丁 | 选定场景，1,000 行 | 选定场景，10,000 行 | 元素移动，1,000 行 | 元素移动，10,000 行 |
| ---- | -- | -----------: | ------------: | -----------: | ------------: |
| 关闭   | 关闭 |         5.4x |          6.1x |         173x |          360x |
| 关闭   | 开启 |         3.1x |          3.0x |        15.7x |         18.9x |
| 开启   | 关闭 |         6.1x |          6.9x |         232x |          600x |
| 开启   | 开启 |         3.4x |          3.1x |        16.8x |         19.7x |

表中单独列出了 `shift`、`unshift`、`splice` 插入和 `reverse` 的结果。Mutative 在副本上执行原生数组方法。关闭插件后，Immer 通过草稿代理逐个移动元素。在 10,000 行的数组中删除第一行，关闭自动冻结和补丁后，Mutative 耗时 7.33 µs，Immer 耗时 6,629 µs。只开启自动冻结时，分别耗时 2.83 µs 和 6,886 µs。详见[各场景的结果](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#large-arrays)。

## 开启补丁 [#with-patches]

开启补丁、关闭自动冻结时，选定工作负载共 126 组，Mutative 在 100 组中更快，16 组差距在 5% 以内，10 组更慢。Immer 与 Mutative 耗时比的几何平均值为 2.72 倍。在 10,000 行的测试中追加一行并插入一个属性，开启补丁时 Mutative 耗时 60.7 µs，关闭时为 61.2 µs。删除第一行则会产生 10,000 个正向补丁和 10,000 个逆向补丁。

下表单位为单次工作负载的微秒数，开启补丁、关闭自动冻结。

<PatchComparisonChart />

| 工作负载                 |     行数 | Mutative |  Immer | Mutative 1.3.0 |
| -------------------- | -----: | -------: | -----: | -------------: |
| 追加一行并插入一个属性          | 10,000 |     60.7 |    173 |            220 |
| 200 次 RTK Query 风格更新 |      — |    1,119 |  1,316 |          2,179 |
| 用 `splice` 删除第一行     |    100 |     4.71 |   68.7 |          3,012 |
| 在中间插入一行              |    100 |     4.40 |   35.9 |          1,202 |
| 用 `shift` 删除第一行      | 10,000 |      382 |  7,723 |        276,615 |
| 反转行顺序                | 10,000 |      387 |  8,460 |        276,376 |
| 更新每一行                | 10,000 |    8,860 | 14,160 |         23,072 |
| 更新 10,000 条记录中的一条    | 10,000 |    1,185 |  2,188 |          1,234 |

## Immer 的数组方法插件 [#immer-array-methods-plugin]

单独开启 Immer 的 `enableArrayMethods()` 插件后，Immer 在 328 组中有 141 组更快。Immer 与 Mutative 耗时比的几何平均值为 1.46 倍。关闭自动冻结和补丁时，对 100 行嵌套数据排序，Immer 耗时 6.43 µs，Mutative 耗时 95.0 µs。

插件会将原始元素传给优化过的谓词和比较函数。[插件基准](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#immer-with-enablearraymethods)中的更新函数只读取回调参数。Immer 11.2.26 已通过修改移出元素和重排嵌套草稿的[回归测试](https://github.com/unadlib/mutative/blob/main/test/immer-array-methods.md)。

## Mutative 与手写 reducer 对比 [#mutative-vs-hand-written-reducers]

手写 reducer 在 160 组中有 136 组更快。复制成本取决于数据结构。向含 10,000 个数字的 Set 添加一个数字时，Mutative 耗时 35.5 µs，手写 reducer 耗时 68.2 µs。只更新小对象的一个字段时，两者分别耗时 0.47 µs 和 0.02 µs。

如果代码反复复制同一结构，展开语法也会变慢。无论更新函数修改多少次，Mutative 每次更新最多复制每个对象一次。

如何避免不必要的草稿、搜索、复制、冻结和补丁，见[性能建议](/zh/docs/advanced-guides/performance-tips)。

## 从 2.0.2 升级 [#upgrading-from-202]

[单独与 Mutative 2.0.2 对比的测试](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#upgrading-from-202)覆盖 39 项工作负载，每项使用 1,000 行数据。每个版本的每组结果都取 5 次运行中最快的一次。共 150 组结果，2.1.0 在 90 组中更快，45 组差距在 5% 以内，15 组更慢。耗时变化的中位数为减少 12.2%。仅使用 `create()` 时，浏览器包经 Brotli 压缩后的体积从 8,293 字节增至 8,801 字节。

开启自动冻结后，首次更新外部冻结的容器可能更慢，因为 Mutative 需要检查访问器和继承的元素。后续更新可以复用检查结果。下表来自另一项测试，每次更新都将一个已冻结的 10,000 行数组中最后一行的某个字段加一。补丁已关闭，单位为微秒每次更新。

| 版本    |   首次修改 | 再次修改同一输入 | 修改上一次的结果 |
| ----- | -----: | -------: | -------: |
| 2.0.2 | 166.89 |   162.05 |   161.58 |
| 2.1.0 | 451.69 |     6.27 |     6.09 |

如果应用每次更新都收到一份新的冻结数据，请测量首次修改的耗时。如果每次更新都使用上一次的结果，请测量连续更新的耗时。行为变化见 [2.1.0 发布说明](/zh/docs/advanced-guides/migration-v2#mutative-210-release-notes)。

## 运行基准测试 [#run-the-benchmarks]

克隆仓库后运行：

```sh
pnpm install --frozen-lockfile
pnpm benchmark:immer:check
pnpm benchmark:immer --isolate --patches both
```

[基准测试指南](https://github.com/unadlib/mutative/blob/main/perf-testing/README.md)介绍了工作负载、选项、内存测量和 CI 回归预算。 大规模、插件和内存测试的完整命令见[复现步骤](https://github.com/unadlib/mutative/blob/main/perf-testing/reports/SUMMARY.md#reproduce)。
