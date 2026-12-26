import type { Locale } from './i18n';

export const tagline = {
  en: ['Correctness first.', 'Fast by default.'],
  zh: ['正确性优先，', '默认即高速。'],
};

export function plainTagline(locale: Locale): string {
  return tagline[locale].join(locale === 'zh' ? '' : ' ');
}

const zh: Record<string, string> = {
  Reducers: 'Reducer 支持',
  'Copyright ©': '版权所有 ©',
  'Admin panels, internal tools and dashboards': '管理面板、内部工具与仪表盘',
  'Using mutative instead of immer, this has reduced the main thread scripting by about 1 second.':
    '使用 Mutative 替代 Immer 后，主线程脚本执行时间减少了约 1 秒。',
  'Replaced Immer with Mutative in its client.':
    '在客户端用 Mutative 替换了 Immer。',
  'Pull request': '拉取请求',
  'February 2025': '2025 年 2 月',
  'A backend with auth, permissions, storage and presence':
    '提供认证、权限、存储和在线状态的后端',
  'Mutative is about 3ms on a single transaction.':
    'Mutative 单次事务约耗时 3 ms。',
  'With Immer, a single transaction took about 8 ms, and about 40 ms as pending transactions were added.':
    '使用 Immer 时，单次事务约需 8 ms，增加待处理事务后约为 40 ms。',
  'September 2024': '2024 年 9 月',
  'An end-to-end encrypted note-taking app': '端到端加密的笔记应用',
  "…you'll notice slight improvements in app responsiveness.":
    '……你会感受到应用响应速度的小幅提升。',
  'Replaced Immer with Mutative in version 3.0.11.':
    '在 3.0.11 版本用 Mutative 替换了 Immer。',
  'Release notes': '发布说明',
  'July 2024': '2024 年 7 月',
  'A rich-text editor for React': 'React 富文本编辑器',
  'All plugin stores now use zustand-mutative for immutable state updates, which is faster than immer.':
    '所有插件 store 现已使用 zustand-mutative 进行不可变状态更新，它比 Immer 更快。',
  'Moved its plugin stores to zustand-mutative in version 42.':
    '在 42 版本将插件 store 迁移到 zustand-mutative。',
  Release: '版本发布',
  'January 2025': '2025 年 1 月',
  'In production': '生产环境',
  'From Immer to Mutative': '从 Immer 到 Mutative',
  'Open-source projects that replaced Immer with Mutative, in their own words.':
    '看看迁移到 Mutative 的开源项目如何评价（以下为引文译文）。',
  'Also used by': '其他使用项目：',
  ' and ': ' 和 ',
  'See who uses Mutative': '查看使用 Mutative 的项目',
  'Time per update, relative to Mutative': '每次更新耗时，相对于 Mutative',
  'Shorter is better. Labels compare times with auto-freeze off.':
    '耗时越短越好。每项结论比较双方关闭自动冻结时的耗时。',
  View: '视图',
  chart: '图表',
  table: '表格',
  'µs per update': 'µs / 次更新',
  'Microseconds per update, shorter is better':
    '每次更新耗时（微秒），越短越好',
  Workload: '工作负载',
  'Without auto-freeze': '均关闭自动冻结时',
  'Workloads in the full suite': '全部基准工作负载',
  'Every result checked against hand-written reducers':
    '每项结果均与手写 reducer 核对',
  'Performance out of the box': '开箱即用的性能',
  'Mutative optimizes common array operations automatically. The ratios below are geometric means of Immer time divided by Mutative time across the full suite.':
    'Mutative 自动优化常见数组操作。下方倍数为全部工作负载中 Immer 耗时与 Mutative 耗时之比的几何平均值。',
  'Cases within 5% count as ties. Explore the timings, slower cases and test settings.':
    '耗时差距在 5% 以内视为持平。查看各项耗时、较慢的案例和测试配置。',
  'See the benchmarks': '查看基准测试',
  'Ready to try Mutative?': '准备好试试 Mutative 了吗？',
  'Learn the most important Mutative concepts in 5 minutes.':
    '用 5 分钟了解 Mutative 最重要的概念。',
  'Get Started': '快速入门',
  'Migrate from Immer': '从 Immer 迁移',
  'Everyday updates': '日常更新',
  'Write natural JavaScript': '用熟悉的 JavaScript 写更新',
  'Mark the third task as done and add a fourth. Both versions keep the first two tasks by reference. With Mutative, you only write the changes.':
    '将第三个任务标为已完成，再添加第四个任务。两种写法都会复用前两个任务的引用。使用 Mutative，只需写出要修改的部分。',
  'Update objects, arrays, Maps and Sets': '更新对象、数组、Map 和 Set',
  'Write a reusable reducer': '编写可复用的 reducer',
  'Spread syntax': '展开语法',
  'With Mutative': '使用 Mutative',
  'Drafts and patches': '草稿与补丁',
  'Correctness you can verify': '可验证的正确性',
  'Mark task A as done and move it to the back of the queue. Compare the original with the update, then replay or undo it.':
    '将任务 A 标为已完成，再移到队尾。对比更新前后的状态，看看重放和撤销会得到什么结果。',
  'Our array tests cover all 4,913 three-step sequences drawn from 17 operations.':
    '数组测试从 17 种操作中连续选择三次，覆盖全部 4,913 种组合。',
  'See the code and tests': '查看代码和测试',
  'Queue operation': '队列操作',
  Update: '更新',
  Replay: '重放',
  Undo: '撤销',
  'Original state': '原状态',
  'Next state': '更新后',
  'Replayed state': '重放后',
  'Restored state': '撤销后',
  Task: '任务',
  Open: '待办',
  Done: '已完成',
  'Same reference': '复用原引用',
  'New reference': '新引用',
  'A changed, so it gets a new object. B moved and kept its reference.':
    '任务 A 修改后生成了新对象。任务 B 只移动了位置，仍复用原引用。',
  'Forward patches reproduce the update. They can copy unchanged objects.':
    '正向补丁重放了更新。即使内容没变，应用补丁时也可能复制对象。',
  'Inverse patches restore the order and values. References can change.':
    '逆向补丁恢复了原有的顺序和内容。对象的引用可能发生变化。',
  'A 2-6x faster alternative to useState with spread operation.':
    '速度是使用展开语法的 useState 的 2–6 倍，可用作替代方案。',
  'A Mutative middleware for Zustand.': 'Zustand 的 Mutative 中间件。',
  'A Mutative extension for Jotai.': 'Jotai 的 Mutative 扩展。',
  'Utilities for using Mutative with XState.':
    '在 XState 中使用 Mutative 的工具。',
  'Yjs collaborative web applications built with Mutative.':
    '用 Mutative 构建 Yjs 协同 Web 应用。',
  'Undo and redo': '撤销与重做',
  'A fast, framework-agnostic undo/redo core powered by Mutative JSON Patch.':
    '基于 Mutative JSON Patch、快速且与框架无关的撤销与重做核心。',
  'A React hook for state time travel with undo, redo, reset and archive.':
    '支持撤销、重做、重置和归档的 React 状态时间旅行 Hook。',
  'An undo and redo middleware for Zustand, built on travels.':
    '基于 travels 的 Zustand 撤销与重做中间件。',
  'A Mutative wrapper with full Immer API compatibility.':
    '完全兼容 Immer API 的 Mutative 封装。',
  Framework: '框架',
  'A framework for building React applications with Mutative.':
    '使用 Mutative 构建 React 应用的框架。',
  'State modules': '状态模块',
  'A concise and flexible state model for Redux, MobX, Vuex, Pinia and more.':
    '面向 Redux、MobX、Vuex、Pinia 等的简洁灵活状态模型。',
  'Mutable updates': '可变更新',
  'A JavaScript library for transactional mutable updates.':
    '支持事务式可变更新的 JavaScript 库。',
  Ecosystem: '生态系统',
  'Works with your stack': '融入你的技术栈',
  'Libraries built on Mutative for React, Zustand, Jotai, XState, Yjs and more.':
    '基于 Mutative，支持 React、Zustand、Jotai、XState、Yjs 等的生态库。',
  'See the ecosystem': '探索生态系统',
  'Mutation makes immutable updates': '用可变写法完成不可变更新',
  'Immutable updates of objects, arrays, Sets and Maps, written as mutations of a draft.':
    '通过修改草稿，对对象、数组、Set 和 Map 进行不可变更新。',
  'High performance': '高性能',
  'Optional freezing': '可选冻结',
  'No freezing of immutable data by default, and auto-freeze when you want it.':
    '默认不冻结不可变数据，需要时可开启自动冻结。',
  'Patches and inverse patches of each update, which can be JSON Patch operations.':
    '每次更新可生成正向与逆向补丁，并支持 JSON Patch 格式。',
  'Custom shallow copy': '自定义浅拷贝',
  'Your own shallow copy for more types of immutable data, such as class instances.':
    '通过自定义浅拷贝支持类实例等更多不可变数据类型。',
  'Non-invasive marking': '非侵入式标记',
  'Mark immutable and mutable data without changing its structure.':
    '无需改变结构，即可标记不可变与可变数据。',
  'Strict mode': '严格模式',
  'Explicit reads of data that is not drafted, which a recipe could otherwise change in place.':
    '显式读取未创建草稿的数据，避免无意中原地修改。',
  'Producers that work as reducers, with Redux and any other immutable state library.':
    'producer 可作为 reducer，配合 Redux 等不可变状态库使用。',
  Features: '功能',
  'Everything immutable updates need': '不可变更新所需的功能',
  'Drafts for every data structure, with patches, freezing, marks and strict mode when you need them.':
    '为多种数据结构提供草稿，按需开启补丁、冻结、标记与严格模式。',
  'Write immutable updates with familiar JavaScript. Mutative tracks edits on a draft and reuses unchanged objects. No plugins or configuration required.':
    '用熟悉的 JavaScript 写不可变更新。Mutative 跟踪草稿上的修改，复用未改动的对象，无需插件或额外配置。',
  Copied: '已复制',
  'Copy the install command': '复制安装命令',
  'Immer (matched)': 'Immer（相同配置）',
  'Immer (defaults)': 'Immer（默认配置）',
  Docs: '文档',
  Introduction: '简介',
  'Getting Started': '快速入门',
  'API Reference': 'API 参考',
  Correctness: '正确性',
  Performance: '性能',
  Community: '社区',
  More: '更多',
  Blog: '博客',
  'Released under the MIT License.': '基于 MIT 许可证发布。',
  'Matched settings': '相同配置',
  'Same auto-freeze and patch settings': '自动冻结与补丁设置一致',
  'Each library’s defaults': '各自默认配置',
  'Only Immer auto-freezes. Both leave patches off.':
    '仅 Immer 开启自动冻结，双方均关闭补丁。',
  'Mutative faster': 'Mutative 更快',
  'Within 5%': '差距在 5% 以内',
  'Immer faster': 'Immer 更快',
  'Geometric mean of Immer time divided by Mutative time':
    'Immer 耗时 ÷ Mutative 耗时（几何平均）',
  'Workloads in this comparison': '对比范围',
  'All workloads, including sorting, searches and replacements. Only cases with comparable results from both libraries count.':
    '全部工作负载，含排序、搜索和整体替换状态。仅统计两个库均有可比结果的案例。',
  'Excludes sorting, recipes using find or findIndex, and whole-state replacements.':
    '排除排序、使用 find 或 findIndex 的更新函数，以及整体替换状态。',
  'time ratio': '耗时比',
  'Median case': '案例中位数',
  'cases favor Mutative': '个案例中 Mutative 更快',
  'How the gap changes with array size': '性能差距如何随数组规模变化',
  'Immer / Mutative time · higher is better for Mutative':
    'Immer 耗时 / Mutative 耗时 · 越高越有利于 Mutative',
  'Array workload group': '数组工作负载分组',
  'Selected workloads': '选定场景',
  'Element moves': '元素移动',
  'Both libraries use the same settings. The vertical axis uses a log scale. Element moves cover shift, unshift, splice insertion, and reverse. Immer’s array-method plugin is off.':
    '两库配置相同。纵轴为对数刻度。元素移动包括 shift、unshift、splice 插入和 reverse。未开启 Immer 数组方法插件。',
  'Selected workloads at 1,000 and 10,000 rows':
    '1,000 行和 10,000 行的选定工作负载',
  'Only workloads that move elements': '仅移动元素的场景',
  'Log scale': '对数刻度',
  Freeze: '冻结',
  '· patches': '· 补丁',
  on: '开启',
  off: '关闭',
  '1,000 rows': '1,000 行',
  '10,000 rows': '10,000 行',
  'at 1k → 10k rows': '规模从 1 千行 → 1 万行',
  'The cost of updates with patches': '生成补丁时的更新成本',
  'Microseconds per update · shorter is better':
    '每次更新耗时（微秒）· 越短越好',
  'Patch benchmark comparator': '补丁性能对比对象',
  'Push a row and insert a property': '追加一行并插入一个属性',
  'Remove the first row with shift': '用 shift 删除第一行',
  'Update every row': '更新每一行',
  'Update one of 10,000 records': '更新 10,000 条记录中的一条',
  '200 RTK Query-style updates': '200 次 RTK Query 风格更新',
  '100 pending and 100 resolved requests':
    '100 个待处理请求和 100 个已完成请求',
  'Update one field of a small object': '更新小对象的一个字段',
  'A tiny plain object': '一个小型普通对象',
  'Add a number to a Set': '向 Set 添加一个数字',
  'A Set of 10,000 numbers': '包含 10,000 个数字的 Set',
  'Remove the first row': '删除第一行',
  'An array of 10,000 rows, with shift()': '使用 shift() 的 10,000 行数组',
  'Update a Map value': '更新 Map 中的值',
  'A Map with 10,000 entries': '包含 10,000 个条目的 Map',
  'Return draft.filter()': '返回 draft.filter()',
  'Filter an array of 10,000 rows': '筛选包含 10,000 行的数组',
  'Immer, auto-freeze': 'Immer，自动冻结',
};

/** English text is also the fallback for product names and technical identifiers. */
export function translator(locale: Locale) {
  return (text: string): string =>
    locale === 'zh' ? (zh[text] ?? text) : text;
}
