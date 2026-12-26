/* eslint-disable @typescript-eslint/no-explicit-any */
import { create, current } from '../src';

// Calls of a spied Set method made on one of the given Sets.
const callsOn = (
  spy: { mock: { contexts: unknown[] } },
  ...sets: Set<unknown>[]
) =>
  spy.mock.contexts.filter((context) => sets.includes(context as any)).length;

test('has and size read a Set draft without indexing or copying it', () => {
  const item = { id: 1 };
  const base = { ids: new Set([1, 2, 3]), items: new Set([item]), item };
  const entries = vi.spyOn(Set.prototype, 'entries');
  const values = vi.spyOn(Set.prototype, 'values');
  try {
    const state = create(base, (draft) => {
      expect(draft.ids.has(2)).toBe(true);
      expect(draft.ids.has(4)).toBe(false);
      expect(draft.ids.size).toBe(3);
      // A draft of an item, read through another path, stands for the item.
      expect(draft.items.has(draft.item)).toBe(true);
      expect(draft.items.has({ id: 1 })).toBe(false);
      expect(draft.items.size).toBe(1);
    });
    expect(state).toBe(base);
    expect(callsOn(entries, base.ids, base.items)).toBe(0);
    expect(callsOn(values, base.ids, base.items)).toBe(0);
  } finally {
    entries.mockRestore();
    values.mockRestore();
  }
});

test('has and size follow changes and iteration of a Set draft', () => {
  const item = { id: 1 };
  const base = { items: new Set<any>([item, 2]), item };
  const state = create(base, (draft) => {
    draft.items.add(3);
    expect(draft.items.has(3)).toBe(true);
    expect(draft.items.size).toBe(3);
    draft.items.delete(2);
    expect(draft.items.has(2)).toBe(false);
    expect(draft.items.size).toBe(2);
    const [first] = draft.items;
    first.id = 2;
    expect(draft.items.has(first)).toBe(true);
    expect(draft.items.has(item)).toBe(true);
    expect(draft.items.has(draft.item)).toBe(true);
  });
  expect([...state.items]).toEqual([{ id: 2 }, 3]);
  expect(base.item).toEqual({ id: 1 });
});

test('a Set draft changed only in its own properties keeps its items', () => {
  const set: Set<number> & { label?: string } = new Set([1, 2]);
  set.label = 'a';
  const state = create({ set }, (draft) => {
    delete (draft.set as any).label;
  });
  expect(state.set).not.toBe(set);
  expect([...state.set]).toEqual([1, 2]);
  expect((state.set as any).label).toBeUndefined();

  create({ set }, (draft) => {
    delete (draft.set as any).label;
    const snapshot = current(draft.set);
    expect(snapshot).not.toBe(set);
    expect([...snapshot]).toEqual([1, 2]);
  });
});

test('has() and delete() answer false for a revoked draft, as a native Set does', () => {
  let revoked: any;
  create({ item: { id: 1 } }, (draft) => {
    revoked = draft.item;
  });
  const rejecting = new Proxy(
    {},
    {
      get(target, key) {
        if (typeof key === 'symbol') throw new Error('rejected');
        return Reflect.get(target, key);
      },
    }
  );
  const base = { items: new Set<any>([1]) };
  const state = create(base, (draft) => {
    expect(new Set([1]).has(revoked)).toBe(false);
    expect(draft.items.has(revoked)).toBe(false);
    expect(draft.items.delete(revoked)).toBe(false);
    expect(draft.items.has(rejecting)).toBe(false);
    expect(draft.items.delete(rejecting)).toBe(false);
  });
  expect(state).toBe(base);

  // Deleting an existing rejecting proxy or revoked draft item does not throw.
  const existing = { items: new Set<any>([rejecting, revoked, 1]) };
  const updated = create(existing, (draft) => {
    expect(draft.items.has(rejecting)).toBe(true);
    expect(draft.items.delete(rejecting)).toBe(true);
    expect(draft.items.has(revoked)).toBe(true);
    expect(draft.items.delete(revoked)).toBe(true);
  });
  expect([...updated.items]).toEqual([1]);
});

test('a nested Set never passes a missing item to the subclass delete method', () => {
  const item = { id: 1 };
  const deletedIds: number[] = [];
  class Items extends Set<typeof item> {
    delete(value: typeof item) {
      deletedIds.push(value.id);
      return super.delete(value);
    }
  }
  const base = { items: new Items([item]), item };
  create(base, (outer) => {
    // The outer Set can match by original, but its iterator yields its own
    // draft of the item. Retry with that exact member if the alias misses.
    const [member] = outer.items;
    const [next, patches] = create(
      { items: outer.items },
      (inner) => {
        const removed =
          inner.items.delete(outer.item) || inner.items.delete(member);
        expect(removed).toBe(true);
      },
      { enablePatches: true }
    );
    expect(next.items.size).toBe(0);
    expect(patches).toMatchObject([{ op: 'remove', path: ['items', 0] }]);
    expect(deletedIds).toEqual([item.id]);
  });
  expect(base.items.has(item)).toBe(true);
});

test('delete() removes the exact member when a Set holds both a draft and its original', () => {
  const originalItem = { id: 1 };
  create({ item: originalItem }, (outer) => {
    const outerDraft = outer.item;
    const base = { items: new Set<any>([originalItem, outerDraft]) };
    const next = create(base, (draft) => {
      expect(draft.items.delete(outerDraft)).toBe(true);
      expect(draft.items.has(originalItem)).toBe(true);
      expect(draft.items.size).toBe(1);
    });
    expect([...next.items]).toEqual([originalItem]);
    expect(next.items.has(originalItem)).toBe(true);
    expect(next.items.has(outerDraft)).toBe(false);
  });

  // Deleting an original item through its draft still works when only the
  // original is in the Set.
  const item = { id: 2 };
  const next = create({ items: new Set([item]), item }, (draft) => {
    expect(draft.items.delete(draft.item)).toBe(true);
  });
  expect(next.items.size).toBe(0);

  // Nested create() over an outer Set draft still deletes an item added to the
  // outer draft when passed the outer draft of that item.
  const nestedItem = { id: 3 };
  for (const enableAutoFreeze of [false, true]) {
    create(
      { item: nestedItem, items: new Set<any>() },
      (outer) => {
        outer.items.add(nestedItem);
        const [innerState, patches] = create(
          { items: outer.items },
          (inner) => {
            expect(inner.items.has(outer.item)).toBe(true);
            expect(inner.items.delete(outer.item)).toBe(true);
            expect(inner.items.size).toBe(0);
          },
          { enablePatches: true, enableAutoFreeze }
        );
        expect(innerState.items.size).toBe(0);
        expect(patches).toEqual([
          { op: 'remove', path: ['items', 0], value: nestedItem },
        ]);
      },
      { enableAutoFreeze }
    );
  }
});
