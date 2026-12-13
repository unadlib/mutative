import type { ProxyDraft } from './interface';
import {
  clearCollection,
  collectionIterator,
  recordDelete,
} from './utils/collection';
import { iteratorSymbol } from './constant';
import { internal } from './internal';
import {
  getProxyDraft,
  getSetMap,
  isObject,
  isDraftable,
  isMarkedMutable,
  latest,
  prepareCopy,
  markFinalization,
  safeGetProxyDraft,
  setItemValue,
} from './utils';
import { checkReadable } from './unsafe';

// A Set draft adds and deletes items in its copy, which holds the items in
// order. `setMap` maps the original items that an iterator drafted to their
// drafts, and the objects that the recipe added, drafts among them, to
// themselves. Finalization replaces the drafts with their final values.

function getItem(target: ProxyDraft, key: any) {
  let value = setItemValue(target, key);
  const currentDraft = getProxyDraft(value);
  const mutable = isMarkedMutable(target.options, value);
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
  return value;
}

function setHas(items: Set<any>, value: any) {
  if (items.has(value)) return true;
  if (!isObject(value)) return false;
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
        prepareCopy(target);
        target.assignedMap!.set(value, true);
        target.copy!.add(value);
        // An added draft is replaced by its final value when finalizing, and an
        // added object is finalized for the drafts it may hold.
        if (isObject(value)) getSetMap(target).set(value, value);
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
        if (!isObject(value)) return false;
        const valueProxyDraft = safeGetProxyDraft(value);
        if (!valueProxyDraft || !source.has(valueProxyDraft.original)) {
          return false;
        }
        item = valueProxyDraft.original;
      }
      const copy: Set<any> = prepareCopy(target);
      // When `source` was an outer Set draft, its `has()` also matches a draft
      // through its original, so re-check against the copied Set itself.
      if (copy !== source && item === value && !copy.has(value)) {
        const valueProxyDraft = safeGetProxyDraft(value);
        if (valueProxyDraft) item = valueProxyDraft.original;
      }
      recordDelete(target, item);
      if (target.setMap) target.setMap.delete(item);
      return copy.delete(item);
    },
    clear: clearCollection,
    values(this: any): IterableIterator<any> {
      return collectionIterator(this, getItem, false);
    },
    entries(this: any): IterableIterator<[any, any]> {
      return collectionIterator(this, getItem, true);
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
