import { ProxyDraft } from './interface';
import { dataTypes, iteratorPrototype, iteratorSymbol } from './constant';
import { internal } from './internal';
import {
  assertDraftActive,
  ensureShallowCopy,
  getProxyDraft,
  getSetMap,
  isDraftable,
  iterateSet,
  latest,
  markChanged,
  markFinalization,
  safeGetProxyDraft,
  setItemValue,
} from './utils';
import { checkReadable } from './unsafe';

// A Set draft adds and deletes items in its copy, which holds the items in
// order. `setMap` maps the original items that an iterator drafted to their
// drafts, and the objects that the recipe added, drafts among them, to
// themselves. Finalization replaces the drafts with their final values.

const getNextIterator =
  (
    target: ProxyDraft<any>,
    iterator: IterableIterator<any>,
    isValuesIterator: boolean
  ) =>
  () => {
    const result = iterator.next();
    if (result.done) return result;
    assertDraftActive(target);
    const key = result.value as any;
    let value = setItemValue(target, key);
    const currentDraft = getProxyDraft(value);
    const mutable =
      target.options.mark?.(value, dataTypes) === dataTypes.mutable;
    if (target.options.strict) {
      checkReadable(key, target.options, mutable);
    }
    // Only an original item still mapped to itself needs a draft. Preserve
    // copies when this mapping has already been finalized.
    if (
      !mutable &&
      !currentDraft &&
      value === key &&
      isDraftable(key, target.options) &&
      !target.finalized &&
      target.original!.has(key)
    ) {
      // draft a draftable original set item
      const proxy = internal.createDraft(
        key,
        target,
        key,
        target.finalities,
        target.options
      );
      getSetMap(target).set(key, proxy);
      value = proxy;
    } else if (currentDraft) {
      // drafted
      value = currentDraft.proxy;
    }
    return {
      done: false,
      value: isValuesIterator ? value : [value, value],
    };
  };

function setHas(items: Set<any>, value: any) {
  if (items.has(value)) return true;
  if (typeof value !== 'object' || value === null) return false;
  const valueProxyDraft = safeGetProxyDraft(value);
  return !!valueProxyDraft && items.has(valueProxyDraft.original);
}

export const setMethods: Record<PropertyKey, Function> = Object.assign(
  Object.create(null),
  {
    has(this: any, value: any) {
      return setHas(latest(getProxyDraft(this)!), value);
    },
    add(this: any, value: any) {
      const target = getProxyDraft(this)!;
      if (!setHas(latest(target), value)) {
        ensureShallowCopy(target);
        markChanged(target);
        target.assignedMap!.set(value, true);
        target.copy!.add(value);
        // An added draft is replaced by its final value when finalizing, and an
        // added object is finalized for the drafts it may hold.
        if (value && typeof value === 'object')
          getSetMap(target).set(value, value);
        markFinalization(target, value, value);
      }
      return this;
    },
    delete(this: any, value: any): boolean {
      const target = getProxyDraft(this)!;
      const source: Set<any> = latest(target);
      // Prefer the exact value held by the Set; fall back to the original item
      // that a draft stands for when the value itself is not present.
      let item = value;
      if (!source.has(value)) {
        if (typeof value !== 'object' || value === null) return false;
        const valueProxyDraft = safeGetProxyDraft(value);
        if (!valueProxyDraft || !source.has(valueProxyDraft.original)) {
          return false;
        }
        item = valueProxyDraft.original;
      }
      ensureShallowCopy(target);
      markChanged(target);
      const copy: Set<any> = target.copy!;
      // When `source` was an outer Set draft, its `has()` also matches a draft
      // through its original, so re-check against the copied Set itself.
      if (copy !== source && item === value && !copy.has(value)) {
        const valueProxyDraft = safeGetProxyDraft(value);
        if (valueProxyDraft) item = valueProxyDraft.original;
      }
      // As for a Map entry, an item of the original is recorded as deleted,
      // and deleting one that the recipe added, a draft among them, leaves no
      // record.
      if (target.original.has(item)) {
        target.assignedMap!.set(item, false);
      } else {
        target.assignedMap!.delete(item);
      }
      if (target.setMap) target.setMap.delete(item);
      return copy.delete(item);
    },
    clear(this: any) {
      const target = getProxyDraft(this)!;
      if (!latest(target).size) return;
      ensureShallowCopy(target);
      markChanged(target);
      // Only the items of the original are recorded as deleted, as for a Map.
      target.assignedMap = new Map();
      for (const value of target.original) {
        target.assignedMap.set(value, false);
      }
      if (target.setMap) target.setMap.clear();
      target.copy!.clear();
    },
    values(this: any): IterableIterator<any> {
      const target = getProxyDraft(this)!;
      ensureShallowCopy(target);
      const iterator = iterateSet(target.copy!);
      return {
        __proto__: iteratorPrototype,
        next: getNextIterator(target, iterator, true),
      } as any;
    },
    entries(this: any): IterableIterator<[any, any]> {
      const target = getProxyDraft(this)!;
      ensureShallowCopy(target);
      const iterator = iterateSet(target.copy!);
      return {
        __proto__: iteratorPrototype,
        next: getNextIterator(
          target,
          iterator,
          false
        ) as () => IteratorReturnResult<any>,
      } as any;
    },
    keys(this: any): IterableIterator<any> {
      return setMethods.values.call(this);
    },
    [iteratorSymbol](this: any) {
      return setMethods.values.call(this);
    },
    forEach(this: any, callback: any, thisArg?: any) {
      const iterator = setMethods.values.call(this);
      let result = iterator.next();
      while (!result.done) {
        callback.call(thisArg, result.value, result.value, this);
        result = iterator.next();
      }
    },
  }
);

if ('difference' in Set.prototype) {
  // for compatibility with new Set methods
  // https://github.com/tc39/proposal-set-methods
  // And `https://github.com/tc39/proposal-set-methods/blob/main/details.md#symbolspecies` has some details about the `@@species` symbol.
  // So we can't use SubSet instance constructor to get the constructor of the SubSet instance.
  (
    [
      'intersection',
      'union',
      'difference',
      'symmetricDifference',
      'isSubsetOf',
      'isSupersetOf',
      'isDisjointFrom',
    ] as const
  ).forEach((method) => {
    setMethods[method] = function (
      this: Set<any>,
      other: ReadonlySetLike<any>
    ) {
      return (Set.prototype[method] as Function).call(
        new Set(setMethods.values.call(this)),
        other
      );
    };
  });
}
