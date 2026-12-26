import { readdirSync, readFileSync } from 'fs';
import { join, relative, resolve } from 'path';
import { transformSync } from 'esbuild';
import * as immer from 'immer';
import * as mutative from '../src';
import { arrayMethodOperations } from './immer-array-methods-cases';

// Run the code examples of the README, of the website docs and of the 2.0
// announcement. An example that imports from `mutative` or `immer`, and from
// no other module, must run as it is written, so that the docs cannot drift
// from the library.

const root = resolve(__dirname, '..');

const modules: Record<string, unknown> = { mutative, immer };

function listDocs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listDocs(path);
    return entry.name.endsWith('.mdx') ? [path] : [];
  });
}

const files = [
  join(root, 'README.md'),
  ...listDocs(join(root, 'website/content/docs')),
  // Earlier posts describe the library as it was when they were published.
  join(root, 'website/content/blog/releases/2.0/index.mdx'),
];

interface Example {
  line: number;
  code: string;
}

const fence = /^```(ts|typescript|js|javascript)\b[^\n]*\n([\s\S]*?)^```/gm;
const importStatement =
  /^import\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm;

function getExamples(markdown: string): Example[] {
  const examples: Example[] = [];
  for (const match of markdown.matchAll(fence)) {
    const code = match[2];
    const sources = [...code.matchAll(importStatement)].map(
      (statement) => statement[3]
    );
    if (sources.length > 0 && sources.every((source) => source in modules)) {
      const line = markdown.slice(0, match.index).split('\n').length;
      examples.push({ line, code });
    }
  }
  return examples;
}

// `import { a, b as c } from 'm'` becomes `const { a, b: c } = modules['m']`.
function bindImports(code: string) {
  return code.replace(
    importStatement,
    (_statement, typeOnly: string | undefined, clause: string, source) => {
      if (typeOnly) return '';
      const module = `__modules[${JSON.stringify(source)}]`;
      const bindings: string[] = [];
      const named = clause.match(/\{([\s\S]*)\}/);
      const rest = clause
        .replace(/\{[\s\S]*\}/, '')
        .replace(/,/g, ' ')
        .trim();
      if (rest.startsWith('* as ')) {
        bindings.push(`const ${rest.slice(5).trim()} = ${module};`);
      } else if (rest) {
        bindings.push(`const ${rest} = ${module}.default;`);
      }
      if (named) {
        const names = named[1]
          .split(',')
          .map((name) => name.trim())
          .filter((name) => name && !name.startsWith('type '))
          .map((name) => name.replace(/\s+as\s+/, ': '));
        bindings.push(`const { ${names.join(', ')} } = ${module};`);
      }
      return bindings.join(' ');
    }
  );
}

const AsyncFunction = (async () => {}).constructor as new (
  ...args: string[]
) => (...args: unknown[]) => Promise<unknown>;

// An example runs as the body of an async function, so it can await, and the
// declarations that it exports become local ones.
function unexport(code: string) {
  return code.replace(
    /^export (?=(async |const |let |function |class ))/gm,
    ''
  );
}

async function runExample(code: string) {
  const { code: script } = transformSync(unexport(bindImports(code)), {
    loader: 'ts',
  });
  await new AsyncFunction('__modules', 'expect', script)(modules, expect);
}

const documents = files
  .map((file) => ({
    name: relative(root, file),
    examples: getExamples(readFileSync(file, 'utf8')),
  }))
  .filter(({ examples }) => examples.length > 0);

// `%s` keeps the whole path in the name, where `$name` would shorten it.
describe.each(documents.map(({ name, examples }) => [name, examples] as const))(
  '%s',
  (_name, examples) => {
    test.each(examples)('the example at line $line', async ({ code }) => {
      // Examples may log, and development builds warn about some of them.
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        await runExample(code);
      } finally {
        log.mockRestore();
        warn.mockRestore();
      }
    });
  }
);

describe('website/content/docs/extra-topics/errors.mdx', () => {
  const page = readFileSync(
    join(root, 'website/content/docs/extra-topics/errors.mdx'),
    'utf8'
  );
  const rows = [...page.matchAll(/^\| +(\d+) \| `(\w+)`[^|]*\| (.+) \|$/gm)];
  const placeholders: Record<number, unknown[]> = {
    7: ['<value>'],
    9: ['<result>'],
    14: [['<path>']],
    16: ['<op>'],
    18: ['<value>'],
  };

  test('lists every error code with its development message', async () => {
    const { die } = await import('../src/error');
    const source = readFileSync(join(root, 'src/error.ts'), 'utf8');
    const codes = [...source.matchAll(/^ {2}(\w+) = (\d+),$/gm)].map(
      ([, name, code]) => [Number(code), name] as const
    );
    expect(rows.map(([, code, name]) => [Number(code), name])).toEqual(
      [...codes, [12, 'InvalidPatchPath']].sort((a, b) => +a[0] - +b[0])
    );
    // Code 12 is retired, so no development message remains for it.
    for (const [, code, , message] of rows.filter((row) => row[1] !== '12')) {
      let error: unknown;
      try {
        (die as (code: number, ...args: unknown[]) => never)(
          Number(code),
          ...(placeholders[Number(code)] ?? [])
        );
      } catch (thrown) {
        error = thrown;
      }
      expect((error as Error).message).toBe(message.replace(/^`|`$/g, ''));
    }
  });
});

test('the documented three-step coverage matches the array tests', () => {
  const count = arrayMethodOperations.length;
  for (const file of [
    'README.md',
    'website/content/docs/getting-started/correctness.mdx',
    'website/content/docs/getting-started/correctness.zh.mdx',
  ]) {
    const text = readFileSync(join(root, file), 'utf8');
    expect(text, file).toContain((count ** 3).toLocaleString('en-US'));
    expect(text, file).toContain(String(count));
  }
});

describe('website/lib/benchmarks.ts', () => {
  const read = (path: string) => readFileSync(join(root, path), 'utf8');
  // The text from a heading to the next heading of its level.
  const section = (text: string, heading: string) => {
    const level = heading.match(/^#+/)![0];
    const start = text.indexOf(`\n${heading}\n`);
    expect(start, heading).not.toBe(-1);
    const end = text.indexOf(`\n${level} `, start + heading.length + 2);
    return text.slice(start, end === -1 ? undefined : end);
  };
  const summary = read('perf-testing/reports/SUMMARY.md');

  test('keeps the versioned behavior comparison in sync across guides', async () => {
    const { benchmarkRun } = await import('../website/lib/benchmarks');
    const table = (file: string) =>
      read(file).match(/^\| [^|]+ \| Mutative [^\n]+\n(?:\|[^\n]+\n)+/m)?.[0];
    const comparison =
      'website/content/docs/extra-topics/comparison-with-immer';
    const english = table(`${comparison}.mdx`);
    const chinese = table(`${comparison}.zh.mdx`);
    const versions = `| Mutative ${benchmarkRun.mutative} | Immer ${benchmarkRun.immer} |`;
    expect(english).toContain(versions);
    expect(chinese).toContain(versions);
    expect(table('README.md')).toBe(english);
    const identifiers = (text: string) =>
      text.split('\n').map((row) => row.match(/`[^`]+`/g));
    expect(identifiers(chinese!)).toEqual(identifiers(english!));
  });

  test('holds the run and the speedups of the performance summary', async () => {
    const { allSpeedups, benchmarkRun, selectedSpeedups } =
      await import('../website/lib/benchmarks');
    const manifest = JSON.parse(read('package.json'));
    expect(benchmarkRun.immer).toBe(manifest.devDependencies.immer);
    const readme = section(read('README.md'), '## Performance');
    expect(readme).toContain(`Mutative ${benchmarkRun.mutative}`);
    expect(readme).toContain(`Immer ${benchmarkRun.immer}`);
    const scope = section(summary, '## Scope and method');
    expect(scope).toContain(`Mutative ${benchmarkRun.mutative} built from`);
    expect(scope).toContain(`${benchmarkRun.machine},`);
    expect(scope).toContain(`Node ${benchmarkRun.node},`);
    expect(scope).toContain(`${benchmarkRun.workloads} scenarios at 100 rows`);
    expect(summary).toContain(`Immer is pinned to ${benchmarkRun.immer} `);
    expect(summary).toContain(
      `${benchmarkRun.selectedWorkloads} selected workloads`
    );
    const results = section(summary, '## Selected workloads');
    const all = `All ${benchmarkRun.workloads} workloads`;
    for (const [settings, speedup] of [
      ['Matched, all modes', selectedSpeedups.matched],
      ["Each library's defaults", selectedSpeedups.defaults],
      [`${all}, matched, all modes`, allSpeedups.matched],
      [`${all}, each library's defaults`, allSpeedups.defaults],
    ] as const) {
      const counts = `${speedup.faster} / ${speedup.within} / ${speedup.slower} of ${speedup.cases}`;
      expect(speedup.faster + speedup.within + speedup.slower).toBe(
        speedup.cases
      );
      const label = settings.startsWith(all)
        ? `All ${benchmarkRun.workloads}`
        : `${benchmarkRun.selectedWorkloads} selected`;
      const mode = settings.includes('defaults')
        ? "each library's defaults"
        : 'matched auto-freeze and patches';
      for (const [table, key, unit] of [
        [results, settings, '×'],
        [readme, `${label}, ${mode}`, 'x'],
      ]) {
        const cells = table
          .split('\n')
          .find((line) => line.startsWith(`| ${key} `))
          ?.split('|')
          .slice(2, 5)
          .map((cell) => cell.trim());
        expect(cells, key).toEqual([
          counts,
          `${speedup.factor}${unit}`,
          `${speedup.median}${unit}`,
        ]);
      }
    }
  });

  test('leads with the full suite and keeps the subset in the detailed results', async () => {
    const { allSpeedups, benchmarkRun, selectedSpeedups } =
      await import('../website/lib/benchmarks');
    const full = [allSpeedups.defaults.factor, allSpeedups.matched.factor];
    const selected = [
      selectedSpeedups.defaults.factor,
      selectedSpeedups.matched.factor,
    ];
    for (const suffix of ['.mdx', '.zh.mdx']) {
      for (const page of [
        'intro',
        'extra-topics/comparison-with-immer',
        'getting-started/performance',
      ]) {
        const path = `website/content/docs/${page}${suffix}`;
        const text = read(path);
        expect(text, path).toContain(`Mutative ${benchmarkRun.mutative}`);
        expect(text, path).toContain(`Immer ${benchmarkRun.immer}`);
        const ratios = [...text.matchAll(/\*\*([\d.]+)(?:x| 倍)\*\*/g)].map(
          ([, value]) => Number(value)
        );
        expect(ratios, path).toEqual(
          page === 'getting-started/performance' ? [...full, ...selected] : full
        );
      }
    }
  });

  test('reports first and repeated edits of frozen arrays separately', () => {
    const upgrade = section(summary, '### Upgrading from 2.0.2');
    const prefix = '| 10,000-row array ';
    const rows = upgrade
      .split('\n')
      .filter((line) => line.startsWith(prefix))
      .map((line) => line.slice(prefix.length));
    expect(rows).toHaveLength(2);
    for (const suffix of ['.mdx', '.zh.mdx']) {
      const path = `website/content/docs/getting-started/performance${suffix}`;
      expect(read(path), path).toContain(rows.join('\n'));
    }
  });

  test('charts the selected large-workload speedups', async () => {
    const { arraySpeedups } = await import('../website/lib/benchmarks');
    const results = section(summary, '## Selected workloads');
    for (const { freeze, patches, selected, moves } of arraySpeedups) {
      const settings = `| ${freeze ? 'on' : 'off'} | ${patches ? 'on' : 'off'} |`;
      const row = results.split('\n').find((line) => line.startsWith(settings));
      const ratios = row
        ?.split('|')
        .slice(3, 7)
        .map((cell) => Number(cell.trim().replace(/×$/, '')));
      expect(ratios, settings).toEqual([...selected, ...moves]);
    }
  });

  test('charts the times of the README and the performance page', async () => {
    const { chartWorkloads } = await import('../website/lib/benchmarks');
    const tables = {
      'README.md': section(read('README.md'), '## Performance'),
      'performance.mdx': section(
        read('website/content/docs/getting-started/performance.mdx'),
        '## Mutative vs Immer'
      ),
    };
    for (const [name, table] of Object.entries(tables)) {
      for (const workload of chartWorkloads) {
        // | Workload | Rows | Mutative | Immer | Immer, auto-freeze | Hand-written |
        const cells = table
          .split('\n')
          .map((line) =>
            line.split('|').map((cell) => cell.trim().replaceAll('`', ''))
          )
          .find((row) => row[1] === workload.name);
        expect({ name, cells: cells?.slice(1, 6) }).toEqual({
          name,
          cells: [
            workload.name,
            workload.rows,
            workload.mutative,
            workload.immer,
            workload.immerAutoFreeze,
          ],
        });
      }
    }
  });

  test('patch chart uses the patch-enabled rows in both tables', async () => {
    const { patchWorkloads } = await import('../website/lib/benchmarks');
    for (const path of [
      'README.md',
      'website/content/docs/getting-started/performance.mdx',
    ]) {
      const rows = read(path)
        .split('\n')
        .filter((line) => line.startsWith('|'))
        .map((line) =>
          line
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        )
        .filter((row) => row.length === 5);
      for (const workload of patchWorkloads) {
        const row = rows.find(
          ([label, size]) =>
            label.replaceAll('`', '') === workload.name &&
            size === workload.rows
        );
        expect(
          row?.slice(2).map((cell) => Number(cell.replaceAll(',', ''))),
          `${path}: ${workload.name}`
        ).toEqual([workload.mutative, workload.immer, workload.mutativeV1]);
      }
    }
  });
});
