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
    apply({}, [
      { op: 'replace', path: [], value: 42 },
      { op: 'remove', path: ['x'] },
    ])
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

test('production freezes members hidden by a Set subclass iterator', () => {
  class FilteredSet extends Set<object> {
    [Symbol.iterator]() {
      return new Set<object>().values();
    }
  }
  const item = { child: {} };
  const next = mutative.create(
    new FilteredSet(),
    (draft) => {
      draft.add(item);
    },
    { enableAutoFreeze: true }
  );
  expect(next.has(item)).toBe(true);
  expect(Object.isFrozen(item)).toBe(true);
  expect(Object.isFrozen(item.child)).toBe(true);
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

test.each([false, true])(
  'auto-freeze ignores discarded copies (frozen base %s)',
  (frozen) => {
    const { create } = mutative;
    const options = { enableAutoFreeze: true };
    const base: any = {
      box: { child: {} },
      rows: [{}, {}],
      map: new Map([['a', {}]]),
      set: new Set([{}]),
    };
    if (frozen) create(base, () => {}, options);
    const discarded = [new Map(), {}, {}, {}];
    const kept = { value: {} };
    const next = create(
      base,
      (draft: any) => {
        draft.box.child.cache = discarded[0];
        delete draft.box;
        draft.rows[0].cache = discarded[1];
        draft.rows[1].cache = kept;
        draft.rows.shift();
        draft.map.get('a').cache = discarded[2];
        draft.map.delete('a');
        const item = [...draft.set][0];
        item.cache = discarded[3];
        draft.set.delete(item);
      },
      options
    );
    expect(next.rows[0].cache).toBe(kept);
    expect(Object.isFrozen(next.rows[0])).toBe(true);
    expect(Object.isFrozen(kept.value)).toBe(true);
    expect(discarded.map(Object.isFrozen)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  }
);

test('auto-freeze follows a modified draft moved out of a deleted branch', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const base: any = create({ box: { item: {} } }, () => {}, options);
  const retained = { nested: {} };
  const next = create(
    base,
    (draft: any) => {
      draft.box.item.added = retained;
      draft.kept = { moved: draft.box.item };
      delete draft.box;
    },
    options
  );
  expect(next.kept.moved.added).toBe(retained);
  expect(Object.isFrozen(next.kept.moved)).toBe(true);
  expect(Object.isFrozen(retained.nested)).toBe(true);
});

test('auto-freeze follows only surviving children of a wide frozen object', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const key = Symbol('shadowed');
  const base: any = { a: { n: 0 }, b: { n: 1 }, [key]: { n: 2 } };
  for (let i = 0; i < 200; i++) base[i] = { n: i };
  Object.freeze(base);
  const first = create(
    base,
    (draft: any) => {
      draft.a.n++;
    },
    options
  );
  const discarded = {};
  const added = { nested: {} };
  let calls = 0;
  // An own field shadows the setter while copying. Deleting the field must
  // not invoke the getter when finalizing the child or generating patches.
  // eslint-disable-next-line no-extend-native
  Object.defineProperty(Object.prototype, key, {
    configurable: true,
    get() {
      calls++;
    },
    set() {
      calls++;
    },
  });
  try {
    const [next, patches] = create(
      first,
      (draft: any) => {
        draft.a.n++;
        draft.b.n++;
        draft[key].extra = discarded;
        delete draft[key];
        draft.added = added;
      },
      { ...options, enablePatches: true }
    );
    expect(calls).toBe(0);
    expect(patches).toContainEqual({ op: 'remove', path: [key] });
    expect(Object.getPrototypeOf(next)).toBe(Object.prototype);
    expect(next.a.n).toBe(2);
    expect(next.b.n).toBe(2);
    expect(Object.isFrozen(next.a)).toBe(true);
    expect(Object.isFrozen(next.b)).toBe(true);
    expect(Object.isFrozen(added.nested)).toBe(true);
    expect(Object.isFrozen(discarded)).toBe(false);
    expect(Object.isFrozen(next[0])).toBe(false);
  } finally {
    Reflect.deleteProperty(Object.prototype, key);
  }
});

test.each([0, 6, 7, 200])(
  'auto-freeze freezes a getter value materialized by copying a frozen object with %i extra fields',
  (width) => {
    const { create } = mutative;
    const options = { enableAutoFreeze: true };
    let reads = 0;
    const base = create(
      {
        ...Object.fromEntries(Array.from({ length: width }, (_, i) => [i, i])),
        count: 0,
        get config() {
          reads++;
          return { nested: {} };
        },
      },
      () => {},
      options
    );
    reads = 0;
    const next = create(
      base,
      (draft) => {
        draft.count++;
      },
      options
    );
    expect(next.config).toBe(next.config);
    expect(reads).toBe(1);
    expect(Object.isFrozen(next.config.nested)).toBe(true);
  }
);

test('a non-extensible array can acquire holes between production updates', () => {
  const base = Object.preventExtensions([1, 2, 3]);
  const edit = () =>
    mutative.create(
      base,
      (draft) => {
        draft[0]++;
      },
      { enableAutoFreeze: true }
    );
  const first = edit();
  delete base[1];
  const next = edit();
  expect(first).toStrictEqual([2, 2, 3]);
  expect(1 in next).toBe(false);
  expect(next[0]).toBe(2);
  expect(next[2]).toBe(3);
  expect(Object.isFrozen(next)).toBe(true);
});

test('auto-freeze handles a fresh value copied from a frozen array index', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  let reads = 0;
  const rows = [0, { nested: {} }];
  Object.defineProperty(rows, 1, {
    enumerable: true,
    get() {
      reads++;
      return { nested: {} };
    },
  });
  const base = create(rows, () => {}, options);
  reads = 0;
  const next = create(
    base,
    (draft) => {
      draft[0] = 1;
    },
    options
  );
  expect(reads).toBe(1);
  expect(Object.isFrozen((next[1] as { nested: object }).nested)).toBe(true);
});

test.each(['object', 'array'])(
  'freezing a copied getter ignores untouched proxies in a frozen %s',
  (kind) => {
    const { create } = mutative;
    const untouched = new Proxy(
      {},
      {
        isExtensible() {
          throw new Error('untouched sibling was inspected');
        },
      }
    );
    let reads = 0;
    const base: any =
      kind === 'array' ? [0, untouched] : { 0: 0, 1: untouched };
    Object.defineProperty(base, 2, {
      enumerable: true,
      get() {
        reads++;
        return { nested: {} };
      },
    });
    Object.freeze(base);
    for (let i = 0; i < 2; i++) {
      const next = create(
        base,
        (draft: any) => {
          draft[0]++;
        },
        { enableAutoFreeze: true }
      );
      expect(next[0]).toBe(1);
      expect(next[1]).toBe(untouched);
      expect(Object.isFrozen(next[2].nested)).toBe(true);
    }
    expect(reads).toBe(2);
  }
);

test.each([4, 200])(
  'repeated edits of a frozen marked instance preserve its %i own fields and prototype',
  (width) => {
    const { create } = mutative;
    const key = Symbol('value');
    let writes = 0;
    class Row {
      [name: PropertyKey]: any;
      set field0(_value: unknown) {
        writes++;
      }
      total() {
        return this.field0 + this.field1;
      }
    }
    const base = new Row();
    for (let i = 0; i < width; i++) {
      Object.defineProperty(base, `field${i}`, { value: i, enumerable: true });
    }
    Object.defineProperty(base, '__proto__', {
      value: 'own',
      enumerable: true,
    });
    base[key] = { id: 42 };
    Object.freeze(base);
    let prev = base;
    for (let i = 0; i < 3; i++) {
      const source = i < 2 ? base : prev;
      const next = create(
        source,
        (draft) => {
          draft.field1++;
          draft.extra = { nested: {} };
        },
        {
          enableAutoFreeze: true,
          mark: (value, types) =>
            value instanceof Row ? types.immutable : undefined,
        }
      );
      expect(Object.getPrototypeOf(next)).toBe(Row.prototype);
      expect(Object.getOwnPropertyDescriptor(next, '__proto__')?.value).toBe(
        'own'
      );
      expect(next[key]).toBe(base[key]);
      expect(next.total()).toBe(source.total() + 1);
      expect(Object.isFrozen(next.extra.nested)).toBe(true);
      expect(writes).toBe(0);
      prev = next;
    }
    expect(base.total()).toBe(1);
  }
);

test('a payload can reach an edited sibling before the sibling is frozen', () => {
  const { create } = mutative;
  // Reading the row first puts the selection ahead of it during finalization.
  const opaque = new Proxy(
    {},
    {
      isExtensible() {
        throw new Error('inspected an unchanged field of the row');
      },
    }
  );
  const row = Object.freeze({ id: 1, opaque });
  const base = Object.freeze({
    row,
    selection: Object.freeze({ current: null as { row: typeof row } | null }),
  });
  const next = create(
    base,
    (draft) => {
      draft.row.id += 1;
      draft.selection.current = { row: draft.row };
    },
    { enableAutoFreeze: true }
  );
  expect(next.selection.current!.row).toBe(next.row);
  expect(next.row.opaque).toBe(opaque);
  expect(next.row.id).toBe(2);
  expect(base.row.id).toBe(1);
  expect(Object.isFrozen(next.row)).toBe(true);
  expect(Object.isFrozen(next.selection.current)).toBe(true);
});

test('successive updates preserve frozen records as their key sets grow and shrink', () => {
  const { create } = mutative;
  type Registry = Record<string, { value: number }>;
  const base = Object.freeze({
    byId: Object.freeze({} as Registry),
    labels: Object.freeze({} as Registry),
  });
  const options = { enableAutoFreeze: true, enablePatches: true } as const;
  let previous = base;
  for (let i = 0; i < 20; i++) {
    const key = `row${i < 10 ? i : 19 - i}`;
    const [next, forward, inverse] = create(
      previous,
      (draft) => {
        if (i < 10) {
          draft.byId[key] = { value: i };
          draft.labels[key] = { value: i };
        } else {
          delete draft.byId[key];
          delete draft.labels[key];
        }
      },
      options
    );
    for (const record of [next.byId, next.labels]) {
      expect(Object.isFrozen(record)).toBe(true);
      if (i < 10) expect(Object.isFrozen(record[key])).toBe(true);
      else expect(record).not.toHaveProperty(key);
    }
    expect(mutative.apply(previous, forward)).toEqual(next);
    expect(mutative.apply(next, inverse)).toEqual(previous);
    previous = next;
  }
  expect(previous).toEqual(base);
});

test('repeated edits of wide frozen children keep additions and deletions local to each snapshot', () => {
  const { create, apply } = mutative;
  const flag = Symbol('keep');
  const stable = { value: 1 };
  const fields: Record<PropertyKey, any> = { [flag]: stable };
  for (let i = 0; i < 200; i++) fields[`field${i}`] = i;
  const options = { enableAutoFreeze: true, enablePatches: true } as const;
  const base = Object.freeze({ fields: Object.freeze(fields) });
  const [first] = create(
    base,
    (draft) => {
      delete draft.fields.field0;
      draft.fields.added = { value: 2 };
    },
    options
  );
  const [second, forward, inverse] = create(
    first,
    (draft) => {
      draft.fields.added.value++;
      draft.fields.field0 = 3;
      delete draft.fields.field1;
    },
    options
  );
  expect(first.fields).not.toHaveProperty('field0');
  expect(first.fields.added.value).toBe(2);
  expect(second.fields).not.toHaveProperty('field1');
  expect(second.fields.field0).toBe(3);
  expect(second.fields.added.value).toBe(3);
  expect(second.fields[flag]).toBe(stable);
  expect(base.fields.field0).toBe(0);
  expect(Object.isFrozen(second.fields.added)).toBe(true);
  expect(apply(first, forward)).toEqual(second);
  expect(apply(second, inverse)).toEqual(first);
});

test('a frozen array can move around an edited row while its sibling Set changes', () => {
  const { create } = mutative;
  class Note {
    detail = {};
  }
  const note = new Note();
  const discarded = new Note();
  // A shallow-frozen Set can hold a value that must never be inspected.
  const opaque = new Proxy(
    {},
    {
      isExtensible() {
        throw new Error('inspected an unchanged item');
      },
    }
  );
  const options = { enableAutoFreeze: true };
  const base = Object.freeze({
    rows: Object.freeze([0, 1, 2].map((id) => Object.freeze({ id }))),
    ids: Object.freeze(new Set([opaque, 0])),
  });
  const next = create(
    base,
    (draft: any) => {
      draft.rows[1].note = note;
      draft.rows.reverse();
      draft.ids.delete(0);
      draft.ids.add(2);
    },
    options
  );
  expect(next.rows.map((row) => row.id)).toEqual([2, 1, 0]);
  expect(Object.isFrozen(next.rows[1])).toBe(true);
  expect(Object.isFrozen(note.detail)).toBe(true);
  expect(next.ids.has(opaque)).toBe(true);
  expect(next.ids.has(2)).toBe(true);
  expect(Object.isFrozen(next.ids)).toBe(true);
  expect(() => (next.ids as Set<unknown>).add(3)).toThrow();
  expect(base.ids.has(0)).toBe(true);
  expect(base.ids.has(2)).toBe(false);

  const last = create(
    next,
    (draft: any) => {
      draft.rows[0].note = discarded;
      draft.rows.shift();
      draft.ids.delete(2);
    },
    options
  );
  expect(last.rows[0]).toBe(next.rows[1]);
  expect(Object.isFrozen(discarded)).toBe(false);
  expect(Object.isFrozen(discarded.detail)).toBe(false);
  expect(last.ids.has(opaque)).toBe(true);
  expect(last.ids.has(2)).toBe(false);
});

test('a frozen array can expose a new inherited getter through a hole', () => {
  const { create } = mutative;
  const options = { enableAutoFreeze: true };
  const length = Array.prototype.length;
  const index = length + 256;
  const rows = create(
    Object.freeze([0]),
    (draft) => {
      draft.length = index + 1;
    },
    options
  );
  // A previous edit must not qualify this sparse array as all data.
  const edit = (draft: number[]) => {
    draft[0]++;
  };
  create(rows, edit, options);
  let reads = 0;
  let item: any;
  try {
    // eslint-disable-next-line no-extend-native
    Object.defineProperty(Array.prototype, index, {
      configurable: true,
      get() {
        reads++;
        return { nested: {} };
      },
    });
    const next = create(rows, edit, options);
    item = next[index];
  } finally {
    // Restoring the original length also removes the temporary getter.
    // eslint-disable-next-line no-extend-native
    Array.prototype.length = length;
  }
  expect(reads).toBe(1);
  expect(Object.isFrozen(item.nested)).toBe(true);
});

test('auto-freeze visits moved, changed rows without freezing untouched values of a shallow-frozen array', () => {
  const { create } = mutative;
  const untouched = { n: 1 };
  const discarded = {};
  const first = {};
  const second = {};
  const base = Object.freeze([{}, untouched, {}, {}]);
  const next = create(
    base,
    (draft: any) => {
      draft[0].child = discarded;
      draft[2].child = first;
      draft[3].child = second;
      draft.shift();
      draft.reverse();
    },
    { enableAutoFreeze: true }
  );
  expect(next[2]).toBe(untouched);
  expect(Object.isFrozen(untouched)).toBe(false);
  expect(Object.isFrozen(discarded)).toBe(false);
  expect((next[0] as any).child).toBe(second);
  expect((next[1] as any).child).toBe(first);
  expect(Object.isFrozen(first)).toBe(true);
  expect(Object.isFrozen(second)).toBe(true);
});

test('changing an entry of a shallow-frozen Map leaves its existing key untouched', () => {
  const { create } = mutative;
  const key = {};
  const base = Object.freeze(new Map([[key, { n: 1 }]]));
  const next = create(
    base,
    (draft) => {
      draft.get(key)!.n++;
    },
    { enableAutoFreeze: true }
  );
  expect(Object.isFrozen(key)).toBe(false);
  expect(next.get(key)!.n).toBe(2);
  expect(Object.isFrozen(next.get(key))).toBe(true);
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

test('auto-freeze skips a value that a frozen Set subclass declined to add', () => {
  class ActiveSet extends Set<{ active: boolean }> {
    add(item: { active: boolean }) {
      return item.active ? super.add(item) : this;
    }
  }
  const accepted = { active: true };
  const rejected = { active: false };
  const next = mutative.create(
    Object.freeze(new ActiveSet()),
    (draft) => {
      draft.add(accepted);
      draft.add(rejected);
    },
    { enableAutoFreeze: true }
  );
  expect([...next]).toStrictEqual([accepted]);
  expect(Object.isFrozen(accepted)).toBe(true);
  expect(Object.isFrozen(rejected)).toBe(false);
});

test('auto-freeze leaves a read-only child and symbol metadata of a marked record alone', () => {
  const metadata = Symbol('metadata');
  const child = { n: 1 };
  const base = Object.freeze({ child, [metadata]: {}, data: {} });
  const next = mutative.create(
    base,
    (draft) => {
      draft.data = { n: draft.child.n + 1 };
      draft[metadata] = { tag: 'new' };
    },
    { enableAutoFreeze: true, mark: mutative.markSimpleObject }
  );
  expect(next.data).toEqual({ n: 2 });
  expect(Object.isFrozen(next.data)).toBe(true);
  expect(next.child).toBe(child);
  expect(Object.isFrozen(child)).toBe(false);
  expect(next[metadata]).toEqual({ tag: 'new' });
  expect(Object.isFrozen(next[metadata])).toBe(false);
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

test('production auto-freeze resolves a child put into a wrapper after assignment', () => {
  const wrapper = { child: { count: 0 } };
  const state = mutative.create(
    { child: { count: 0 }, wrapper },
    (draft) => {
      const fresh = { ...wrapper };
      draft.wrapper = fresh;
      fresh.child = draft.child;
      draft.child.count++;
    },
    { enableAutoFreeze: true }
  );
  expect(state.wrapper.child).toBe(state.child);
  expect(state.wrapper.child.count).toBe(1);
  expect(Object.isFrozen(state.wrapper)).toBe(true);
});

test('production freezes fresh rows without first scanning them for drafts', () => {
  let scans = 0;
  const row = new Proxy(
    { nested: { count: 1 } },
    {
      ownKeys(target) {
        // Object.freeze prevents extensions before enumerating the keys.
        if (Object.isExtensible(target)) scans++;
        return Reflect.ownKeys(target);
      },
    }
  );
  const rows = [row];
  const base = { rows: [] as typeof rows };
  const [state, patches, inverse] = mutative.create(
    base,
    (draft) => {
      draft.rows = rows;
    },
    { enableAutoFreeze: true, enablePatches: true }
  );
  expect(scans).toBe(0);
  expect(state.rows).toBe(rows);
  expect(patches[0].value).toBe(rows);
  expect(inverse[0].value).toBe(base.rows);
  for (const value of [state, rows, row, row.nested])
    expect(Object.isFrozen(value)).toBe(true);
});

test('a caught rejection leaves the outer producer free to freeze and emit patches', async () => {
  const { create, apply } = mutative;
  const options = { enablePatches: true, enableAutoFreeze: true } as const;
  const base = { count: 0 };
  const error = new Error('aborted');
  const [state, patches, inverse] = await create(
    base,
    async (outer) => {
      const pending = create({}, async (other) => {
        // Even if the result is discarded, each owner still has pending writes.
        create(
          { wrapper: {}, items: new Set<object>() },
          (inner) => {
            inner.wrapper = { outer, other };
            inner.items.add(outer);
            inner.items.add(other);
          },
          options
        );
        await Promise.resolve();
        throw error;
      });
      await expect(pending).rejects.toBe(error);
      outer.count++;
    },
    options
  );
  expect(state.count).toBe(1);
  expect(Object.isFrozen(state)).toBe(true);
  expect(apply(base, patches)).toEqual(state);
  expect(apply(state, inverse)).toEqual(base);
});

test('production only searches assigned data while another draft can be present', async () => {
  const { create } = mutative;
  const assign = (item: object) =>
    create({ wrapper: null as any }, (draft) => {
      draft.wrapper = { nested: [item] };
    });
  const data = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error('visited unrelated payload');
      },
    }
  );
  const [manual, finish] = create({ count: 0 });
  const first = assign(manual);
  manual.count++;
  const result = finish();
  expect(first.wrapper.nested[0]).toBe(result);

  let second: any;
  const state = await create({ count: 0 }, async (draft) => {
    await Promise.resolve();
    second = assign(draft);
    draft.count++;
  });
  expect(second.wrapper.nested[0]).toBe(state);
  expect(state.count).toBe(1);

  expect(() =>
    create({}, () => {
      throw new Error('abort');
    })
  ).toThrow('abort');
  await expect(
    create({}, async () => {
      throw new Error('reject');
    })
  ).rejects.toThrow('reject');
  expect(assign(data).wrapper.nested[0]).toBe(data);
});

test('independent producers resolve nested drafts even on a non-extensible global', async () => {
  vi.resetModules();
  const other = await import('../src');
  expect(other.create).not.toBe(mutative.create);
  const [outer, finish] = mutative.create({ count: 0 });
  const base = { rows: [] as { count: number }[] };
  let state: typeof base;
  // Run only the second producer with a locked global. It cannot register
  // a shared counter, so it must still search the new array for drafts.
  const scope = globalThis;
  try {
    Object.defineProperty(scope, 'globalThis', { value: Object.freeze({}) });
    state = other.create(base, (draft) => {
      draft.rows = [outer];
    });
  } finally {
    Object.defineProperty(scope, 'globalThis', { value: scope });
  }
  outer.count++;
  const result = finish();
  // Compare by identity without inspecting a potentially revoked proxy.
  expect(Object.is(state.rows[0], result)).toBe(true);
  expect(state.rows[0].count).toBe(1);
});

test('independently loaded copies resolve drafts held by the other producer', async () => {
  vi.resetModules();
  const other = await import('../src');
  expect(other.create).not.toBe(mutative.create);
  for (const enableAutoFreeze of [false, true]) {
    const [outer, finish] = other.create({ count: 0 });
    const state = mutative.create(
      { rows: [] as { count: number }[] },
      (draft) => {
        draft.rows = [outer];
      },
      { enableAutoFreeze }
    );
    outer.count++;
    const result = finish();
    expect(state.rows[0]).toBe(result);
    expect(state.rows[0].count).toBe(1);
  }
});
