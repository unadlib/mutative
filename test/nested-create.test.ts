import { apply, create, type Patches, rawReturn } from '../src';

describe('drafts whose original is a draft of an outer create() call', () => {
  test('a Set draft is copied through the outer draft', () => {
    const base = { set: new Set([1, 2]) };
    const state = create(base, (draft) => {
      const result = create({ set: draft.set }, (innerDraft) => {
        innerDraft.set.add(3);
        innerDraft.set.delete(1);
      });
      expect([...result.set]).toEqual([2, 3]);
      expect([...draft.set]).toEqual([1, 2]);
    });
    expect(state).toBe(base);
  });

  test('a draft of a Set subclass is copied through the outer draft', () => {
    class TagSet extends Set<string> {}
    const base = { tags: new TagSet(['a', 'b']) };
    const state = create(base, (draft) => {
      const result = create({ tags: draft.tags }, (innerDraft) => {
        innerDraft.tags.add('c');
        innerDraft.tags.delete('a');
      });
      expect(result.tags).toBeInstanceOf(TagSet);
      expect([...result.tags]).toEqual(['b', 'c']);
      expect([...draft.tags]).toEqual(['a', 'b']);
    });
    expect(state).toBe(base);
  });

  test('a Map draft is copied through the outer draft', () => {
    const base = { map: new Map([['a', 1]]) };
    const state = create(base, (draft) => {
      const result = create({ map: draft.map }, (innerDraft) => {
        innerDraft.map.set('b', 2);
        innerDraft.map.delete('a');
      });
      expect([...result.map]).toEqual([['b', 2]]);
      expect([...draft.map]).toEqual([['a', 1]]);
    });
    expect(state).toBe(base);
  });
});

// The inner call finalizes the value it drafted at the key it read, where it
// finds the outer draft instead; that draft is left to the outer call.
describe('a draft of an outer create() call placed where an inner one read', () => {
  const makeBase = () => ({ item: { value: 0, nested: { value: 0 } } });
  const placements: [string, (innerDraft: any, item: any) => void][] = [
    [
      'at a key',
      (innerDraft, item) => {
        expect(innerDraft.slot).toEqual({});
        innerDraft.slot = item;
      },
    ],
    [
      'at a key and at a new key',
      (innerDraft, item) => {
        expect(innerDraft.slot).toEqual({});
        innerDraft.slot = item;
        innerDraft.extra = item;
      },
    ],
    [
      'at an index and at a new key',
      (innerDraft, item) => {
        expect(innerDraft.list[0]).toEqual({});
        innerDraft.list[0] = item;
        innerDraft.extra = item;
      },
    ],
  ];

  test.each(placements)('%s', (_, place) => {
    const base = makeBase();
    let innerPatches: Patches = [];
    const [state, patches, inversePatches] = create(
      base,
      (draft) => {
        draft.item.value = 1;
        [, innerPatches] = create(
          { slot: {}, list: [{}] },
          (innerDraft) => place(innerDraft, draft.item),
          { enablePatches: true }
        );
        // The outer recipe still changes the draft after the inner call.
        draft.item.nested.value = 2;
      },
      { enablePatches: true }
    );
    expect(base).toStrictEqual(makeBase());
    expect(state).toStrictEqual({ item: { value: 1, nested: { value: 2 } } });
    expect(apply(makeBase(), patches)).toStrictEqual(state);
    expect(apply(state, inversePatches)).toStrictEqual(makeBase());
    // The inner patches address the inner state only.
    expect(innerPatches.some((patch) => patch.path[0] === 'item')).toBe(false);
    expect(() => apply({ slot: {}, list: [{}] }, innerPatches)).not.toThrow();
  });

  // An inner call that finalized the outer draft would mark it done whether
  // or not either call makes patches, and the outer recipe would then change
  // the base through it.
  const patchOptions: [boolean, boolean][] = [
    [false, false],
    [true, false],
    [false, true],
  ];
  test.each(
    placements.flatMap(([name, place]) =>
      patchOptions.map(
        ([outer, inner]): [string, boolean, boolean, typeof place] => [
          name,
          outer,
          inner,
          place,
        ]
      )
    )
  )(
    '%s, with outer patches %s and inner patches %s',
    (_, outer, inner, place) => {
      const base = makeBase();
      const recipe = (draft: ReturnType<typeof makeBase>) => {
        draft.item.value = 1;
        create(
          { slot: {}, list: [{}] },
          (innerDraft) => place(innerDraft, draft.item),
          { enablePatches: inner }
        );
        draft.item.nested.value = 2;
      };
      const state = outer
        ? create(base, recipe, { enablePatches: true })[0]
        : create(base, recipe);
      expect(base).toStrictEqual(makeBase());
      expect(state).toStrictEqual({ item: { value: 1, nested: { value: 2 } } });
    }
  );
});

test.each([false, true])(
  'direct assignments keep an unchanged outer draft when the outer recipe returns a replacement: %s',
  (replace) => {
    const base = { item: { count: 0 } };
    let inner: any;
    create(base, (draft) => {
      inner = create(
        { value: null as object | null, items: new Set<object>() },
        (other) => {
          other.value = draft.item;
          other.items.add(draft.item);
        },
        { enableAutoFreeze: true }
      );
      return replace ? rawReturn({ item: { count: 2 } }) : undefined;
    });
    expect(inner.value).toBe(base.item);
    expect([...inner.items][0]).toBe(base.item);
    expect(Object.isFrozen(base.item)).toBe(false);
  }
);

test.each(['wrapper', 'Set draft'])(
  'a failed producer does not prevent another draft in the same %s from finalizing',
  (container) => {
    type State = { count: number };
    const error = new Error('aborted');
    let failed: State;
    let refs: Iterable<State>;
    const state = create({ count: 0 }, (outer) => {
      expect(() =>
        create({ count: 0 }, (other) => {
          failed = other;
          if (container === 'wrapper') {
            refs = create({ refs: [] as State[] }, (inner) => {
              inner.refs = [other, outer];
            }).refs;
          } else {
            refs = create(new Set<State>(), (inner) => {
              inner.add(other);
              inner.add(outer);
            });
          }
          throw error;
        })
      ).toThrow(error);
      outer.count++;
    });
    expect(() => failed.count).toThrow(TypeError);
    expect([...refs!][1]).toBe(state);
    expect(state.count).toBe(1);
  }
);

describe('drafts inside a newly assigned wrapper', () => {
  test('a lone root leaves fresh data untouched without auto-freeze', () => {
    const row = new Proxy(
      {},
      {
        ownKeys() {
          throw new Error('unexpected traversal');
        },
      }
    );
    const rows = [row];
    const next = create({ rows: [] as object[] }, (draft) => {
      draft.rows = rows;
    });
    expect(next.rows).toBe(rows);
    expect(Object.isFrozen(row)).toBe(false);
  });

  test('the initial walk propagates errors reading a draft marker', () => {
    const error = new Error('symbol access denied');
    const item = new Proxy(
      {},
      {
        get(target, key) {
          if (typeof key === 'symbol') throw error;
          return Reflect.get(target, key);
        },
      }
    );
    expect(() =>
      create({ child: {}, refs: [] as object[] }, (draft) => {
        draft.refs = [draft.child, item];
      })
    ).toThrow(error);
  });

  test.each([false, true])(
    'an outer draft remains live until its owner finishes (change %s)',
    (change) => {
      const base = { item: { count: 0 }, extra: { count: 3 } };
      let inner: any;
      const outer = create(base, (draft) => {
        inner = create(
          { wrapper: null as object | null },
          (other) => {
            other.wrapper = {
              list: [{ item: draft.item }],
              map: new Map([['key', draft.item]]),
              set: new Set([draft.item, draft.extra]),
              overwritten: draft.item,
            };
          },
          { enableAutoFreeze: true }
        );
        expect(inner.wrapper.list[0].item).toBe(draft.item);
        inner.wrapper.overwritten = 'kept';
        if (change) draft.item.count++;
      });
      expect(inner.wrapper.list[0].item).toBe(outer.item);
      expect(inner.wrapper.map.get('key')).toBe(outer.item);
      expect([...inner.wrapper.set][0]).toBe(outer.item);
      expect([...inner.wrapper.set][1]).toBe(outer.extra);
      expect(inner.wrapper.overwritten).toBe('kept');
      expect(outer.item.count).toBe(change ? 1 : 0);
      expect(base.item.count).toBe(0);
      expect(Object.isFrozen(base.item)).toBe(false);
    }
  );

  test('resolves an outer draft inside a data property without reading getters', () => {
    const key = Symbol('ref');
    const [outer, finish] = create({ count: 0 });
    const state = create({ wrapper: null as any }, (draft) => {
      draft.wrapper = Object.defineProperty(
        {
          get untouched() {
            throw new Error('getter read');
          },
        },
        key,
        { value: [{ ref: outer }] }
      );
    });
    outer.count++;
    const result = finish();
    expect(state.wrapper[key][0].ref).toBe(result);
  });

  test('auto-freeze diagnoses a wrapped root like a direct circular reference', () => {
    expect(() =>
      create(
        { wrapper: null as any },
        (draft) => {
          draft.wrapper = { self: draft };
        },
        { enableAutoFreeze: true }
      )
    ).toThrow('Forbids circular reference');
  });
});

test('reading a slot before replacing it with an outer draft preserves later edits', () => {
  let inner: any;
  const state = create({ item: { count: 0 } }, (draft) => {
    inner = create({ slot: { count: -1 } }, (other) => {
      expect(other.slot.count).toBe(-1);
      other.slot = draft.item;
    });
    draft.item.count++;
  });
  expect(inner.slot).toBe(state.item);
  expect(inner.slot.count).toBe(1);
});
