/* eslint-disable @typescript-eslint/no-explicit-any */
import { apply, create } from '../src';

// `delete` removes an own property; the entries of a Map and the items of a
// Set are no properties, so it leaves them, and the patches for them, alone.

test('deleting an inherited method of a Map draft records no entry', () => {
  const base = { map: new Map([['a', 1]]) };
  const [next, patches, inversePatches] = create(
    base,
    (draft) => {
      expect(delete (draft.map as any).get).toBe(true);
      draft.map.set('b', 2);
      expect(draft.map.get('b')).toBe(2);
    },
    { enablePatches: true }
  );
  expect([...next.map]).toEqual([
    ['a', 1],
    ['b', 2],
  ]);
  expect(next.map.get).toBe(Map.prototype.get);
  expect(patches).toEqual([{ op: 'add', path: ['map', 'b'], value: 2 }]);
  expect(inversePatches).toEqual([{ op: 'remove', path: ['map', 'b'] }]);
  expect(apply(base, patches)).toEqual(next);
  expect(apply(next, inversePatches)).toEqual(base);
});

test('deleting an inherited property of a Map or Set draft changes nothing', () => {
  for (const frozen of [false, true]) {
    const base = create(
      { map: new Map([['a', 1]]), set: new Set([1]) },
      () => {},
      { enableAutoFreeze: frozen }
    );
    const [next, patches] = create(
      base,
      (draft) => {
        delete (draft.map as any).set;
        delete (draft.map as any).clear;
        delete (draft.map as any).delete;
        delete (draft.set as any).add;
        delete (draft.set as any).clear;
        delete (draft.set as any).delete;
        delete (draft.set as any).missing;
      },
      { enablePatches: true }
    );
    expect(next).toBe(base);
    expect(patches).toEqual([]);
  }
});

test('deleting an own property of a Map draft keeps its entries', () => {
  const map: Map<string, number> & { label?: string } = new Map([['a', 1]]);
  map.label = 'a';
  const [next, patches] = create(
    { map },
    (draft) => {
      delete (draft.map as any).label;
    },
    { enablePatches: true }
  );
  expect(next.map).not.toBe(map);
  expect([...next.map]).toEqual([['a', 1]]);
  expect((next.map as any).label).toBeUndefined();
  expect(patches).toEqual([]);
});

test('deleting an inherited property of an object draft changes nothing', () => {
  const base = { a: 1, nested: { b: 1 } };
  const [next, patches, inversePatches] = create(
    base,
    (draft) => {
      delete (draft as any).toString;
      delete (draft.nested as any).hasOwnProperty;
      delete (draft as any).missing;
    },
    { enablePatches: true }
  );
  expect(next).toBe(base);
  expect(patches).toEqual([]);
  expect(inversePatches).toEqual([]);
});

test('deleting an own property of an object draft still removes it', () => {
  const base: { a?: number; b: number } = { a: 1, b: 2 };
  const [next, patches, inversePatches] = create(
    base,
    (draft) => {
      delete draft.a;
    },
    { enablePatches: true }
  );
  expect(next).toEqual({ b: 2 });
  expect(patches).toEqual([{ op: 'remove', path: ['a'] }]);
  expect(inversePatches).toEqual([{ op: 'add', path: ['a'], value: 1 }]);
});
