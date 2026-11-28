/* eslint-disable @typescript-eslint/no-explicit-any */
import { apply, create, unsafe } from '../src';

// Entries of a Map and items of a Set are no properties of their drafts, and
// properties of a Map or Set draft are read as they are, without drafts.

test('a Map entry keyed like a property is no property of its draft', () => {
  const base = {
    map: new Map<any, any>([
      ['__proto__', { a: 1 }],
      ['constructor', { b: 1 }],
    ]),
  };
  const [next, patches, inversePatches] = create(
    base,
    (draft) => {
      expect(Reflect.get(draft.map, '__proto__')).toBe(Map.prototype);
      expect(draft.map.constructor).toBe(Map);
      draft.map.get('__proto__').a = 2;
      draft.map.set('c', 1);
    },
    { enablePatches: true }
  );
  expect(Object.getPrototypeOf(next.map)).toBe(Map.prototype);
  expect([...next.map.keys()]).toEqual(['__proto__', 'constructor', 'c']);
  expect(next.map.get('__proto__')).toEqual({ a: 2 });
  expect(next.map.get('constructor')).toBe(base.map.get('constructor'));
  expect(base.map.get('__proto__')).toEqual({ a: 1 });
  expect(apply(base, patches)).toEqual(next);
  expect(apply(next, inversePatches)).toEqual(base);
});

test('a getter of a Map subclass reads entries through the draft', () => {
  class Registry extends Map<string, { n: number }> {
    get first() {
      return this.values().next().value;
    }
  }
  const base = {
    registry: new Registry([
      ['first', { n: 1 }],
      ['second', { n: 2 }],
    ]),
  };
  const next = create(base, (draft) => {
    (draft.registry as unknown as Registry).first!.n = 5;
  });
  expect(next.registry).toBeInstanceOf(Registry);
  expect(next.registry.get('first')).toEqual({ n: 5 });
  expect(next.registry.get('second')).toBe(base.registry.get('second'));
  expect(base.registry.get('first')).toEqual({ n: 1 });
});

test('an own field of a Map subclass reads as it is', () => {
  class Store extends Map<string, number> {
    meta = { version: 1 };
  }
  const base = { store: new Store([['a', 1]]) };
  const next = create(base, (draft) => {
    const store = draft.store as unknown as Store;
    expect(store.meta).toBe(base.store.meta);
    store.set('b', 2);
    expect(store.meta).toEqual({ version: 1 });
  });
  expect(next.store).toBeInstanceOf(Store);
  expect([...next.store]).toEqual([
    ['a', 1],
    ['b', 2],
  ]);
});

test('an own field of a Set subclass is no item of its draft', () => {
  class Tags extends Set<string> {
    info = { count: 0 };
  }
  const base = { tags: new Tags(['a']) };
  const next = create(base, (draft) => {
    const tags = draft.tags as unknown as Tags;
    expect(tags.info).toBe(base.tags.info);
    tags.add('b');
    expect(tags.info).toEqual({ count: 0 });
  });
  expect(next.tags).toBeInstanceOf(Tags);
  expect([...next.tags]).toEqual(['a', 'b']);
});

test('in strict mode, an object in an own field of a Map or Set draft is read in unsafe()', () => {
  class Store extends Map<string, number> {
    meta = { version: 1 };
    label = 'a';
  }
  class Tags extends Set<string> {
    info = { count: 0 };
  }
  const base = { store: new Store([['a', 1]]), tags: new Tags(['a']) };
  const message = `Strict mode: Mutable data cannot be accessed directly, please use 'unsafe(callback)' wrap.`;
  const state = create(
    base,
    (draft) => {
      const store = draft.store as unknown as Store;
      const tags = draft.tags as unknown as Tags;
      expect(() => store.meta).toThrow(message);
      expect(() => tags.info).toThrow(message);
      expect(store.label).toBe('a');
      expect(store.size).toBe(1);
      expect(unsafe(() => store.meta)).toBe(base.store.meta);
      expect(unsafe(() => tags.info)).toBe(base.tags.info);
    },
    { strict: true }
  );
  expect(state).toBe(base);
});

test('in strict mode, an own getter of a Map or Set draft checks non-draft return values', () => {
  const message = `Strict mode: Mutable data cannot be accessed directly, please use 'unsafe(callback)' wrap.`;
  for (const enableAutoFreeze of [false, true]) {
    const meta = { count: 0 };
    const tags = new Set<{ v: number }>([{ v: 1 }]);
    Object.defineProperty(tags, 'meta', {
      get() {
        return meta;
      },
      enumerable: true,
      configurable: true,
    });
    Object.defineProperty(tags, 'first', {
      get() {
        return this.values().next().value;
      },
      enumerable: true,
      configurable: true,
    });
    const mapMeta = { count: 0 };
    const map = new Map<string, { v: number }>([['a', { v: 1 }]]);
    Object.defineProperty(map, 'meta', {
      get() {
        return mapMeta;
      },
      enumerable: true,
      configurable: true,
    });
    Object.defineProperty(map, 'first', {
      get() {
        return this.get('a');
      },
      enumerable: true,
      configurable: true,
    });
    const base = { tags, map };
    expect(() =>
      create(
        base,
        (draft) => {
          (draft.tags as any).meta.count += 1;
        },
        { strict: true, enableAutoFreeze }
      )
    ).toThrow(message);
    expect(meta.count).toBe(0);

    expect(() =>
      create(
        base,
        (draft) => {
          (draft.map as any).meta.count += 1;
        },
        { strict: true, enableAutoFreeze }
      )
    ).toThrow(message);
    expect(mapMeta.count).toBe(0);

    // Own getters returning drafts (reading through `this`) and reads inside
    // `unsafe()` still work.
    const next = create(
      base,
      (draft) => {
        expect(unsafe(() => (draft.tags as any).meta)).toBe(meta);
        expect(unsafe(() => (draft.map as any).meta)).toBe(mapMeta);
        (draft.tags as any).first.v = 2;
        (draft.map as any).first.v = 3;
      },
      { strict: true, enableAutoFreeze }
    );
    expect([...next.tags][0]).toEqual({ v: 2 });
    expect(next.map.get('a')).toEqual({ v: 3 });
    expect([...base.tags][0]).toEqual({ v: 1 });
    expect(base.map.get('a')).toEqual({ v: 1 });
  }
});
