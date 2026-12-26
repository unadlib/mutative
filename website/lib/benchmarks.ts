/**
 * Shared figures for the home and performance charts, from
 * `perf-testing/reports/SUMMARY.md` and the performance page's rounded tables.
 * Keep these figures and the documentation aligned when updating a run.
 */

/** Pin both measured versions here, even when the package version changes. */
export const benchmarkRun = {
  machine: 'Apple M1 Max',
  node: '24.16.0',
  mutative: '2.1.0',
  immer: '11.2.26',
  workloads: 103,
  selectedWorkloads: 83,
};

export const benchmarkComparison = `Mutative ${benchmarkRun.mutative} vs Immer ${benchmarkRun.immer}`;

/**
 * Geometric means, medians, and outcome counts for the selected workloads of
 * the performance summary.
 */
export const selectedSpeedups = {
  /** Both libraries freezing or not, and both generating patches or not. */
  matched: {
    factor: 3.3,
    median: 1.52,
    faster: 386,
    within: 77,
    slower: 57,
    cases: 520,
  },
  /** Mutative without auto-freeze, and Immer with it, both without patches. */
  defaults: {
    factor: 4.78,
    median: 1.76,
    faster: 114,
    within: 10,
    slower: 9,
    cases: 133,
  },
};

/** The same figures over all workloads of the suite, omitting none. */
export const allSpeedups = {
  matched: {
    factor: 2.94,
    median: 1.35,
    faster: 450,
    within: 109,
    slower: 89,
    cases: 648,
  },
  defaults: {
    factor: 3.48,
    median: 1.66,
    faster: 131,
    within: 18,
    slower: 16,
    cases: 165,
  },
};

/** Rounded geometric means from the performance page's large-array table. */
export const arraySpeedups = [
  { freeze: false, patches: false, selected: [5.4, 6.1], moves: [173, 360] },
  { freeze: false, patches: true, selected: [3.1, 3.0], moves: [15.7, 18.9] },
  { freeze: true, patches: false, selected: [6.1, 6.9], moves: [232, 600] },
  { freeze: true, patches: true, selected: [3.4, 3.1], moves: [16.8, 19.7] },
] as const;

/** Selected rows of the performance page's patches-on, freeze-off table, in µs. */
export const patchWorkloads = [
  {
    name: 'Push a row and insert a property',
    rows: '10,000',
    mutative: 60.7,
    immer: 173,
    mutativeV1: 220,
  },
  {
    name: 'Remove the first row with shift',
    rows: '10,000',
    mutative: 382,
    immer: 7723,
    mutativeV1: 276615,
  },
  {
    name: 'Update every row',
    rows: '10,000',
    mutative: 8860,
    immer: 14160,
    mutativeV1: 23072,
  },
  {
    name: 'Update one of 10,000 records',
    rows: '10,000',
    mutative: 1185,
    immer: 2188,
    mutativeV1: 1234,
  },
] as const;

/** A workload of the home page chart, as the README's table names it. */
export interface ChartWorkload {
  /** Its name in the README's table of selected results. */
  name: string;
  /** Its size, in the column of rows of that table; `—` for none. */
  rows: string;
  /** What the chart says about its state. */
  detail: string;
  /**
   * Microseconds per update, as that table rounds them: Mutative and Immer
   * without auto-freeze, and Immer with its default auto-freeze.
   */
  mutative: string;
  immer: string;
  immerAutoFreeze: string;
}

/**
 * Examples from the README include wins, close results and a slower update.
 */
export const chartWorkloads: ChartWorkload[] = [
  {
    name: '200 RTK Query-style updates',
    rows: '—',
    detail: '100 pending and 100 resolved requests',
    mutative: '997',
    immer: '1,045',
    immerAutoFreeze: '1,274',
  },
  {
    name: 'Update one field of a small object',
    rows: '—',
    detail: 'A tiny plain object',
    mutative: '0.47',
    immer: '0.56',
    immerAutoFreeze: '0.82',
  },
  {
    name: 'Add a number to a Set',
    rows: '10,000',
    detail: 'A Set of 10,000 numbers',
    mutative: '35.5',
    immer: '928',
    immerAutoFreeze: '993',
  },
  {
    name: 'Remove the first row',
    rows: '10,000',
    detail: 'An array of 10,000 rows, with shift()',
    mutative: '7.33',
    immer: '6,629',
    immerAutoFreeze: '6,886',
  },
  {
    name: 'Update a Map value',
    rows: '10,000',
    detail: 'A Map with 10,000 entries',
    mutative: '542',
    immer: '542',
    immerAutoFreeze: '548',
  },
  {
    name: 'Return draft.filter()',
    rows: '10,000',
    detail: 'Filter an array of 10,000 rows',
    mutative: '2,898',
    immer: '2,392',
    immerAutoFreeze: '2,544',
  },
];
