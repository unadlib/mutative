/* eslint-disable @typescript-eslint/no-explicit-any */
// Production builds evaluate the library with `__DEV__` false, module
// initialization included, so the library is imported after the flag is set.
let mutative: typeof import('../src');

beforeAll(async () => {
  globalThis.__DEV__ = false;
  mutative = await import('../src');
});

const minified = (code: number) =>
  `Minified Mutative error #${code}; visit https://mutative.js.org/docs/extra-topics/errors`;

test('errors carry their minified code', () => {
  const { create, current } = mutative;
  expect(() => create(new Date() as any, () => {})).toThrow(minified(0));
  expect(() =>
    create({ map: new Map() }, (draft: any) => {
      draft.map.size2 = 1;
    })
  ).toThrow(minified(1));
  expect(() =>
    create({ list: [] as number[] }, (draft: any) => {
      draft.list.key = 1;
    })
  ).toThrow(minified(2));
  expect(() => current({} as any)).toThrow(minified(7));
});

test('patch, original() and rawReturn() errors carry their minified code', () => {
  const { apply, create, original, rawReturn } = mutative;
  expect(() =>
    apply({ a: 1 }, [{ op: 'replace', path: ['__proto__', 'x'], value: 1 }])
  ).toThrow(minified(13));
  expect(() =>
    apply({ a: 1 }, [{ op: 'add', path: ['a', 'b', 'c'], value: 1 }])
  ).toThrow(minified(14));
  expect(() =>
    apply({ set: new Set([1]) }, [
      { op: 'replace', path: ['set', 0], value: 2 },
    ])
  ).toThrow(minified(15));
  expect(() =>
    apply({ a: 1 }, [{ op: 'copy' as any, path: ['a'], value: 1 }])
  ).toThrow(minified(16));
  create({ a: 1 }, (draft) => {
    expect(() => apply(draft, [], {})).toThrow(minified(17));
  });
  expect(() => original({})).toThrow(minified(18));
  expect(() => (rawReturn as any)()).toThrow(minified(19));
  expect(() => (rawReturn as any)({}, {})).toThrow(minified(20));
  expect(() =>
    apply({ a: 1 }, [{ op: 'replace', path: [], value: { b: 1 } }], {
      mutable: true,
    })
  ).toThrow(minified(21));
});

test('production builds skip the check of drafts used as Map keys', () => {
  const { create } = mutative;
  // Development builds throw here; production builds keep the key, as v1 did.
  expect(() =>
    create({ key: { id: 1 }, map: new Map<any, string>() }, (draft) => {
      draft.map.set(draft.key, 'value');
    })
  ).not.toThrow();
});

test('auto-freeze passes over primitives in Maps, Sets, and arrays', () => {
  const { create } = mutative;
  const state = create(
    {
      map: new Map<number, string>([[1, 'a']]),
      set: new Set([1]),
      list: [1, 'b'] as (number | string)[],
    },
    (draft) => {
      draft.map.set(2, 'b');
      draft.set.add(2);
      draft.list.push(3);
    },
    { enableAutoFreeze: true }
  );
  expect([...state.map]).toStrictEqual([
    [1, 'a'],
    [2, 'b'],
  ]);
  expect([...state.set]).toStrictEqual([1, 2]);
  expect(state.list).toStrictEqual([1, 'b', 3]);
  expect(Object.isFrozen(state)).toBe(true);
  expect(Object.isFrozen(state.list)).toBe(true);
  // Frozen results reject the mutators their types already omit.
  expect(() => (state.map as any).set(3, 'c')).toThrow(minified(11));
  expect(() => (state.set as any).add(3)).toThrow(minified(11));

  // Once the base state is frozen, only the values assigned into each copy are
  // visited, and primitives among them are passed over as well.
  const next = create(
    state,
    (draft) => {
      draft.map.set(3, 'c');
      draft.set.add(3);
      draft.list.push(4);
    },
    { enableAutoFreeze: true }
  );
  expect(next.map.get(3)).toBe('c');
  expect([...next.set]).toStrictEqual([1, 2, 3]);
  expect(next.list).toStrictEqual([1, 'b', 3, 4]);
  expect(Object.isFrozen(next.map)).toBe(true);
  expect(Object.isFrozen(next.set)).toBe(true);
  expect(Object.isFrozen(next.list)).toBe(true);
});

test('auto-freeze leaves typed arrays and functions as they are', () => {
  const { create } = mutative;
  const handler = () => 1;
  const state = create(
    { bytes: new Uint8Array([1]), handler, count: 1 },
    (draft) => {
      draft.count += 1;
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(state)).toBe(true);
  expect(Object.isFrozen(state.bytes)).toBe(false);
  expect(Object.isFrozen(state.handler)).toBe(false);
});

test('auto-freeze freezes a Map or Set that holds itself', () => {
  const { create } = mutative;
  const state = create(
    {} as { map?: Map<string, any>; set?: Set<any> },
    (draft) => {
      const map = new Map<string, any>();
      map.set('self', map);
      const set = new Set<any>();
      set.add(set);
      draft.map = map;
      draft.set = set;
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(state.map)).toBe(true);
  expect(state.map!.get('self')).toBe(state.map);
  expect(Object.isFrozen(state.set)).toBe(true);
  expect(state.set!.has(state.set)).toBe(true);
});

test('strict mode does not warn about unchanged drafts', () => {
  const { create } = mutative;
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  create(
    Array.from({ length: 2000 }, (_, id) => ({ id })),
    (draft) => {
      draft.find((row) => row.id === -1);
    },
    { strict: true }
  );
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test('option and return value warnings are not printed', () => {
  const { apply, create, rawReturn } = mutative;
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  apply({ count: 1 }, [{ op: 'replace', path: ['count'], value: 2 }], {
    mutable: true,
    enableAutoFreeze: true,
  });
  create({ a: { b: 1 } }, () => ({ a: { b: 2 } }));
  create({ a: { b: 1 } }, (draft) => rawReturn({ a: draft.a }), {
    strict: true,
  });
  rawReturn(1 as any);
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});

test('string patch paths skip the check of Map keys that are not strings', () => {
  const { create } = mutative;
  const [, patches] = create(
    {
      map: new Map<number, any>([
        [1, { v: 1 }],
        [2, 1],
      ]),
    },
    (draft) => {
      draft.map.get(1).v = 2;
      draft.map.set(2, 3);
    },
    { enablePatches: { pathAsArray: false } }
  );
  expect(patches).toStrictEqual([
    { op: 'replace', path: '/map/1/v', value: 2 },
    { op: 'replace', path: '/map/2', value: 3 },
  ]);
});

test('with auto-freeze, returned values are not searched inside frozen objects', () => {
  const { create, isDraft } = mutative;
  let reads = 0;
  const payload = Object.freeze({
    get rows() {
      reads += 1;
      return [] as number[];
    },
  });
  const baseState = { a: { value: 1 }, payload, nested: { a: { value: 2 } } };
  const recipe = (draft: any) => ({
    a: draft.a,
    payload,
    nested: { a: draft.a },
  });
  const state = create(baseState, recipe, { enableAutoFreeze: true });
  expect(reads).toBe(0);
  expect(state.payload).toBe(payload);
  expect(state.nested.a).toBe(baseState.a);
  expect(isDraft(state.nested.a)).toBe(false);
  // Without auto-freeze, frozen objects are searched as before.
  create(baseState, recipe);
  expect(reads).toBe(1);
});

test('with auto-freeze, drafts that frozen returned values hold stay unresolved', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const baseState = { a: { value: 1 }, held: {} as any };
  const state = create(
    baseState,
    (draft) => ({ a: draft.a, held: Object.freeze({ a: draft.a }) }),
    options
  );
  expect(state.a).toBe(baseState.a);
  expect(() => state.held.a.value).toThrow(TypeError);

  const holdInFrozen = (draft: any) => {
    const inner: Record<string, any> = {};
    const held = Object.freeze({ inner });
    inner.a = draft.a;
    return { a: draft.a, held };
  };
  const next = create(baseState, holdInFrozen, options);
  expect(() => next.held.inner.a.value).toThrow(TypeError);
  // Without auto-freeze, frozen objects are searched as before.
  expect(create(baseState, holdInFrozen).held.inner.a).toBe(baseState.a);
});

test('with auto-freeze, a frozen returned value is not searched', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const baseState = { a: { value: 1 }, held: {} as any };
  let reads = 0;
  const previous = Object.freeze({
    a: baseState.a,
    get held() {
      reads += 1;
      return {};
    },
  });
  // An earlier state is returned as it is.
  expect(create(baseState, () => previous, options)).toBe(previous);
  expect(reads).toBe(0);
  // A draft in an unfrozen object that the frozen returned value holds stays
  // unresolved.
  const holdUnderFrozenRoot = (draft: typeof baseState) =>
    Object.freeze({ a: baseState.a, held: { a: draft.a } });
  const state = create(baseState, holdUnderFrozenRoot, options);
  expect(() => state.held.a.value).toThrow(TypeError);
  // Without auto-freeze, the returned value is searched as before.
  expect(create(baseState, holdUnderFrozenRoot).held.a).toBe(baseState.a);
  expect(create(baseState, () => previous).held).toEqual({});
  expect(reads).toBe(2);
});

test('selective production auto-freeze skips untouched frozen siblings and freezes all modified branches', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  let siblingReads = 0;
  const untouched = Object.freeze({
    get trap() {
      siblingReads += 1;
      return 1;
    },
  });
  const base = Object.freeze({
    count: 0,
    untouched,
    list: Object.freeze([Object.freeze({ id: 1 }), Object.freeze({ id: 2 })]),
  });

  const next = create(
    base,
    (draft: any) => {
      draft.count += 1;
      draft.list.push({ id: 3, nested: { value: 3 } });
    },
    options
  );
  expect(siblingReads).toBe(0);
  expect(Object.isFrozen(next)).toBe(true);
  expect(Object.isFrozen(next.list)).toBe(true);
  expect(Object.isFrozen(next.list[2])).toBe(true);
  expect(Object.isFrozen((next.list[2] as any).nested)).toBe(true);
});

test('selective production auto-freeze handles cross-draft references in both creation orders', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const base = create(
    { a: { x: 1, ref: null as any }, b: { y: 1, ref: null as any } },
    () => {},
    options
  );

  // Earlier draft assigned into later draft: b.ref = a
  const first = create(
    base,
    (draft) => {
      const a = draft.a;
      const b = draft.b;
      b.ref = a;
      a.x = 2;
    },
    options
  );
  expect(first.b.ref).toBe(first.a);
  expect(Object.isFrozen(first)).toBe(true);
  expect(Object.isFrozen(first.a)).toBe(true);
  expect(Object.isFrozen(first.b)).toBe(true);

  // Later draft assigned into earlier draft: a.ref = b
  const second = create(
    base,
    (draft) => {
      const a = draft.a;
      const b = draft.b;
      a.ref = b;
      b.y = 2;
    },
    options
  );
  expect(second.a.ref).toBe(second.b);
  expect(Object.isFrozen(second)).toBe(true);
  expect(Object.isFrozen(second.a)).toBe(true);
  expect(Object.isFrozen(second.b)).toBe(true);
});

test('selective production auto-freeze freezes Map keys/values, Set additions, custom mark copies, and respects symbol/non-enumerable keys', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };

  // Map keys and values
  const baseMapState = create(
    { map: new Map<any, any>([[{ k: 0 }, { v: 0 }]]) },
    () => {},
    options
  );
  const newKey = { k: 1 };
  const newVal = { v: 1, inner: { z: 2 } };
  const nextMapState = create(
    baseMapState,
    (draft) => {
      draft.map.set(newKey, newVal);
    },
    options
  );
  expect(Object.isFrozen(nextMapState.map)).toBe(true);
  expect(Object.isFrozen(newKey)).toBe(true);
  expect(Object.isFrozen(newVal)).toBe(true);
  expect(Object.isFrozen(newVal.inner)).toBe(true);

  // Set additions (plain object and modified draft)
  const baseSetState = create(
    { a: { n: 1 }, set: new Set<any>([{ n: 0 }]) },
    () => {},
    options
  );
  const added = { n: 2, deep: { ok: true } };
  const nextSetState = create(
    baseSetState,
    (draft) => {
      const a = draft.a;
      a.n = 10;
      draft.set.add(added);
      draft.set.add(a);
    },
    options
  );
  expect(Object.isFrozen(nextSetState.set)).toBe(true);
  expect(Object.isFrozen(added)).toBe(true);
  expect(Object.isFrozen(added.deep)).toBe(true);
  expect(Object.isFrozen(nextSetState.a)).toBe(true);
  expect(nextSetState.set.has(nextSetState.a)).toBe(true);

  // Custom copy function mark
  const baseCustom = create(
    { foo: { bar: 1, child: null as any } },
    () => {},
    options
  );
  const customChild = { nested: 1 };
  const nextCustom = create(
    baseCustom,
    (draft) => {
      draft.foo.bar = 2;
      draft.foo.child = customChild;
    },
    {
      enableAutoFreeze: true,
      mark: ((target: any) =>
        target === baseCustom.foo ? () => ({ ...target }) : undefined) as any,
    }
  );
  expect(Object.isFrozen(nextCustom.foo)).toBe(true);
  expect(Object.isFrozen(nextCustom.foo.child)).toBe(true);

  // Symbol properties are not frozen, self-references terminate
  const sym = Symbol('keep-mutable');
  const symVal = { mutable: true };
  const baseObj = create(
    { a: 1 } as Record<PropertyKey, any>,
    () => {},
    options
  );
  const nextObj = create(
    baseObj,
    (draft) => {
      draft[sym] = symVal;
      draft.self = draft;
    },
    options
  );
  expect(Object.isFrozen(nextObj)).toBe(true);
  expect(Object.isFrozen(nextObj[sym])).toBe(false);
  expect(nextObj.self).toBe(nextObj);
});

test('production auto-freeze takes the values that a frozen object of the base state keeps as frozen', () => {
  const { create } = mutative;
  // `Object.freeze()` freezes only the object itself; see the auto-freeze
  // guide.
  const base = Object.freeze({ user: { name: 'Ada' }, tags: ['a'] });
  const next = create(
    base,
    (draft) => {
      draft.user.name = 'Grace';
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(next)).toBe(true);
  expect(Object.isFrozen(next.user)).toBe(true);
  expect(next.tags).toBe(base.tags);
  expect(Object.isFrozen(next.tags)).toBe(false);
});

test('production auto-freeze freezes the entries set on a Map that the base state holds frozen', () => {
  const { create } = mutative;
  const base = create(
    {
      map: new Map<any, any>([
        ['a', { v: 1 }],
        ['b', { v: 2 }],
      ]),
    },
    () => {},
    { enableAutoFreeze: true }
  );
  const key = { k: 1 };
  const next = create(
    base,
    (draft) => {
      draft.map.set(key, { v: 2, deep: { w: 1 } });
      draft.map.set('n', 1);
      draft.map.delete('b');
    },
    { enableAutoFreeze: true }
  );
  const value = next.map.get(key);
  expect([...next.map.keys()]).toEqual(['a', key, 'n']);
  expect(next.map.get('a')).toBe(base.map.get('a'));
  expect(Object.isFrozen(key)).toBe(true);
  expect(Object.isFrozen(value)).toBe(true);
  expect(Object.isFrozen(value.deep)).toBe(true);
  expect(() => (next.map as Map<any, any>).set('b', 1)).toThrow(minified(11));
});

test('production auto-freeze freezes an unchanged unfrozen draft added to a frozen Set', () => {
  const { create } = mutative;
  const frozenSet = create(new Set<any>([1]), () => {}, {
    enableAutoFreeze: true,
  });
  const base: {
    set: ReadonlySet<any>;
    obj?: { x: number; nested: { y: number } };
  } = {
    set: frozenSet,
    obj: { x: 1, nested: { y: 2 } },
  };
  const next = create(
    base,
    (draft) => {
      draft.set.add(draft.obj);
      delete draft.obj;
    },
    { enableAutoFreeze: true }
  );
  const added = [...next.set][1];
  expect(added).toBe(base.obj);
  expect(Object.isFrozen(next.set)).toBe(true);
  expect(Object.isFrozen(added)).toBe(true);
  expect(Object.isFrozen(added.nested)).toBe(true);
});

test('production auto-freeze short-circuits multi-step cycles back to a frozen copy', () => {
  const { create } = mutative;
  const untouched = { kept: 1 };
  const base = Object.freeze({
    a: null as any,
    b: { x: 1 },
    untouched,
  });
  const next = create(
    base,
    (draft) => {
      draft.b.x = 2;
      draft.a = { back: draft };
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(next)).toBe(true);
  expect(Object.isFrozen(next.a)).toBe(true);
  expect(next.a.back).toBe(next);
  expect(Object.isFrozen(next.untouched)).toBe(false);
});

test('production auto-freeze handles frozen array length and index updates without walking untouched items', () => {
  const { create } = mutative;
  const untouched = { untouched: true };
  const base = Object.freeze({
    list: Object.freeze([untouched, Object.freeze({ id: 2 })]),
  });
  const next = create(
    base,
    (draft: any) => {
      draft.list[1] = { id: 20, nested: { ok: true } };
      draft.list.length = 3;
      draft.list[2] = { id: 30 };
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(next)).toBe(true);
  expect(Object.isFrozen(next.list)).toBe(true);
  expect(Object.isFrozen(next.list[0])).toBe(false);
  expect(Object.isFrozen(next.list[1])).toBe(true);
  expect(Object.isFrozen((next.list[1] as any).nested)).toBe(true);
  expect(Object.isFrozen(next.list[2])).toBe(true);
});

test('production auto-freeze freezes a value returned after a mark copied a value on read', () => {
  const { create } = mutative;
  class Box {
    constructor(public value: number) {}
  }
  const next = create(
    { box: new Box(1) } as any,
    (draft: any) => {
      // A mark that returns a copy function copies the value when it is
      // read, which marks the root draft operated without changing the
      // state, so the recipe may still return a new value.
      expect(draft.box.value).toBe(1);
      return { fresh: { nested: 1 } };
    },
    {
      enableAutoFreeze: true,
      mark: ((value: any) =>
        value instanceof Box ? () => new Box(value.value) : undefined) as any,
    }
  );
  expect(Object.isFrozen(next)).toBe(true);
  expect(Object.isFrozen(next.fresh)).toBe(true);
});
