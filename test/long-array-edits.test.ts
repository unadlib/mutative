/* eslint-disable no-bitwise */
import { isDeepStrictEqual } from 'node:util';
import { apply, create, type Patches } from '../src';
import { PROXY_DRAFT } from '../src/constant';

// Random edits of arrays long enough that reading their rows registers more
// than the 128 child drafts above which a single stationary splice keeps the
// registry in place, so that relocation runs on large registries. Each recipe
// reads rows first, then moves, removes and inserts rows and drafts it holds,
// and the array is compared with a plain array given the same edits, with
// the patches replayed both ways.

type Row = { id: number; v: number } | number;

const createRandom = (seed: number) => {
  let state = seed;
  return (limit: number) => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) % limit;
  };
};

// `isDeepStrictEqual` compares in a fraction of the time of `expect`, which
// then describes the difference.
const same = (actual: unknown, expected: unknown, context: string) => {
  if (isDeepStrictEqual(actual, expected)) return;
  expect(actual, context).toStrictEqual(expected);
  throw new Error(`${context}: the values are not deeply strictly equal`);
};

const copyRows = (rows: Row[]) =>
  rows.map((row) => (typeof row === 'object' ? { ...row } : row));

describe.each([
  { enableAutoFreeze: false, seed: 0x3c6ef3 },
  { enableAutoFreeze: true, seed: 0x1b873593 },
])(
  'long arrays with enableAutoFreeze $enableAutoFreeze',
  ({ enableAutoFreeze, seed }) => {
    test('random edits after reading many rows match a plain array', () => {
      const random = createRandom(seed);
      const samples = 150;
      let large = 0;
      for (let sample = 0; sample < samples; sample += 1) {
        const length = 160 + random(200);
        const base: Row[] = Array.from({ length }, (_, id) =>
          random(10) === 0 ? id : { id, v: 0 }
        );
        const before = copyRows(base);
        let model: Row[] = [];
        let nextId = length;
        let reached = false;
        const steps: number[] = [];
        const recipe = (draft: Row[]) => {
          model = copyRows(base);
          // Drafts removed from the array, with the rows of the plain array.
          const held: [any, Row][] = [];
          const hold = (pair: [any, Row]) => {
            if (typeof pair[1] === 'object') held.push(pair);
          };
          const take = () => held.splice(random(held.length), 1)[0];
          const reads = random(10) < 8 ? length : random(length);
          for (let index = 0; index < reads; index += 1) {
            const read = random(4) ? index : random(draft.length);
            if (draft[read] === undefined) throw new Error(`no row ${read}`);
          }
          const registry = (draft as any)[PROXY_DRAFT].children;
          reached = !!registry && registry.indices.length >= 128;
          const count = 1 + random(14);
          for (let step = 0; step < count; step += 1) {
            const size = draft.length;
            const at = size ? random(size) : 0;
            const code = random(13);
            steps.push(code);
            switch (code) {
              case 0:
                if (size)
                  hold([draft.splice(-1, 1)[0], model.splice(-1, 1)[0]]);
                break;
              case 1:
              case 2: {
                // A single replacement at the end or in place.
                if (!size) break;
                const index = code === 1 ? size - 1 : at;
                const id = (nextId += 1);
                hold([
                  draft.splice(index, 1, { id, v: code })[0],
                  model.splice(index, 1, { id, v: code })[0],
                ]);
                break;
              }
              case 3:
                if (size)
                  hold([draft.splice(at, 1)[0], model.splice(at, 1)[0]]);
                break;
              case 4:
                if (held.length) {
                  const [row, plain] = take();
                  draft.push(row);
                  model.push(plain);
                }
                break;
              case 5:
                draft.reverse();
                model.reverse();
                break;
              case 6:
                hold([draft.shift(), model.shift()!]);
                break;
              case 7: {
                const id = (nextId += 1);
                draft.unshift({ id, v: 3 });
                model.unshift({ id, v: 3 });
                break;
              }
              case 8: {
                const row = draft[at];
                const plain = model[at];
                if (typeof row === 'object' && typeof plain === 'object') {
                  row.v += 5;
                  plain.v += 5;
                }
                break;
              }
              case 9:
                if (held.length) {
                  const [row, plain] = held[random(held.length)];
                  row.v += 7;
                  (plain as { v: number }).v += 7;
                }
                break;
              case 10:
                if (held.length) {
                  const [row, plain] = take();
                  draft.splice(at, 0, row);
                  model.splice(at, 0, plain);
                }
                break;
              case 11:
                hold([draft.pop(), model.pop()!]);
                break;
              default:
                if (held.length && size) {
                  const [row, plain] = take();
                  hold([draft[at], model[at]]);
                  draft[at] = row;
                  model[at] = plain;
                }
            }
          }
        };
        const [next, patches, inversePatches] = create(base, recipe, {
          enablePatches: true,
          enableAutoFreeze,
        }) as [Row[], Patches, Patches];
        if (reached) large += 1;
        const context = `sample ${sample}, length ${length}: ${steps.join(',')}`;
        same(next, model, context);
        same(base, before, context);
        same(apply(base, patches), next, context);
        same(apply(next, inversePatches), base, context);
      }
      // Most recipes reach a large registry.
      expect(large).toBeGreaterThan(samples / 2);
    });
  }
);
