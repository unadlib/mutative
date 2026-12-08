/* eslint-disable @typescript-eslint/no-explicit-any */
import { create } from '../src';

// Auto-freeze freezes objects, arrays, Maps and Sets. Typed arrays and
// DataViews cannot be frozen while they have elements, and functions are left
// as they are, by development and production builds alike.

const views = () => ({
  bytes: new Uint8Array([1, 2, 3]),
  floats: new Float64Array([0.5]),
  view: new DataView(new ArrayBuffer(4)),
  buffer: Buffer.from('ab'),
});

test.each([
  ['unchanged', () => {}],
  [
    'changed',
    (draft: any) => {
      draft.count += 1;
    },
  ],
])(
  'auto-freeze leaves typed arrays and DataViews of %s states as they are',
  (_, recipe) => {
    const base = {
      count: 1,
      ...views(),
      list: [new Uint8Array([4])],
      map: new Map([['bytes', new Uint8Array([5])]]),
      set: new Set([new Uint16Array([6])]),
    };
    const state = create(base, recipe, { enableAutoFreeze: true });
    expect(Object.isFrozen(state)).toBe(true);
    expect(Object.isFrozen(state.list)).toBe(true);
    expect(Object.isFrozen(state.map)).toBe(true);
    expect(Object.isFrozen(state.set)).toBe(true);
    for (const value of [
      state.bytes,
      state.floats,
      state.view,
      state.buffer,
      state.list[0],
      state.map.get('bytes'),
      ...state.set,
    ]) {
      expect(Object.isFrozen(value)).toBe(false);
    }
    const bytes: Uint8Array = state.bytes as any;
    bytes[0] = 9;
    expect(state.bytes[0]).toBe(9);
  }
);

test('auto-freeze leaves functions as they are', () => {
  const handler = Object.assign(() => 1, { calls: 0 });
  class Point {
    constructor(public x: number) {}
  }
  const base = { handler, Point, nested: { handler } };
  const state = create(
    base,
    (draft) => {
      (draft as any).extra = { value: 1 };
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(state)).toBe(true);
  expect(Object.isFrozen((state as any).extra)).toBe(true);
  expect(Object.isFrozen(state.handler)).toBe(false);
  expect(Object.isFrozen(state.Point)).toBe(false);
  state.handler.calls += 1;
  expect(handler.calls).toBe(1);

  const rootFn = Object.assign(() => 2, { calls: 0 });
  const frozenRoot = create(rootFn, () => {}, { enableAutoFreeze: true });
  expect(frozenRoot).toBe(rootFn);
  expect(Object.isFrozen(rootFn)).toBe(false);
});

test('auto-freeze recovers circular reference state after throwing and across re-entrant freezes', () => {
  expect(() =>
    create(
      { nested: {} as any },
      (draft) => {
        draft.nested.self = draft.nested;
      },
      { enableAutoFreeze: true }
    )
  ).toThrow('Forbids circular reference: ~/nested');

  // Subsequent auto-freeze calls must start with a clean cycle stack.
  const clean = create(
    { a: { b: 1 } },
    (draft) => {
      draft.a.b = 2;
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(clean)).toBe(true);
  expect(Object.isFrozen(clean.a)).toBe(true);

  // Re-entrant auto-freeze inside a getter keeps outer cycle tracking intact.
  const innerResult: any[] = [];
  const outer = create(
    { a: null as any },
    (draft) => {
      draft.a = {
        get trigger() {
          const inner = create(
            { x: { y: 1 } },
            (innerDraft) => {
              innerDraft.x.y = 2;
            },
            { enableAutoFreeze: true }
          );
          innerResult.push(inner);
          return { ok: true };
        },
      };
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(outer)).toBe(true);
  expect(Object.isFrozen(outer.a)).toBe(true);
  expect(Object.isFrozen(innerResult[0])).toBe(true);
  expect(Object.isFrozen(innerResult[0].x)).toBe(true);

  expect(() =>
    create(
      { a: null as any },
      (draft) => {
        const holder: any = {
          get trigger() {
            create(
              { z: 1 },
              (d) => {
                d.z = 2;
              },
              { enableAutoFreeze: true }
            );
            return 1;
          },
        };
        holder.self = holder;
        draft.a = holder;
      },
      { enableAutoFreeze: true }
    )
  ).toThrow('Forbids circular reference: ~/a');
});
