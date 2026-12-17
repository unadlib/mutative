import type { ProxyDraft } from './interface';
import { collectionMethods, recordDelete } from './utils/collection';
import { internal } from './internal';
import {
  getProxyDraft,
  getSetMap,
  isObject,
  latest,
  prepareCopy,
  markFinalization,
  safeGetProxyDraft,
  setItemValue,
} from './utils';
import { draftStrategy } from './unsafe';

// A Set draft adds and deletes items in its copy, which holds the items in
// order. `setMap` maps the original items that an iterator drafted to their
// drafts, and the objects that the recipe added, drafts among them, to
// themselves. Finalization replaces the drafts with their final values.

function getItem(target: ProxyDraft, key: any) {
  let value = setItemValue(target, key);
  const currentDraft = getProxyDraft(value);
  if (currentDraft) return currentDraft.proxy;
  // Only an original item still mapped to itself needs a draft. Preserve
  // copies when this mapping has already been finalized.
  if (
    draftStrategy(target, key) &&
    value === key &&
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
  }
  return value;
}

// A Set can contain undefined, so absence needs a separate sentinel.
const missing = Symbol('missing');

function findItem(items: Set<any>, value: any) {
  if (items.has(value)) return value;
  const draft = safeGetProxyDraft(value);
  return draft && items.has(draft.original) ? draft.original : missing;
}

export const setMethods = Object.assign(collectionMethods(getItem, true), {
  has(this: any, value: any) {
    return findItem(latest(getProxyDraft(this)!), value) !== missing;
  },
  add(this: any, value: any) {
    const target = getProxyDraft(this)!;
    if (findItem(latest(target), value) === missing) {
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
    let item = findItem(source, value);
    if (item === missing) return false;
    const copy: Set<any> = prepareCopy(target);
    // An outer Set draft can match a draft through its original. Resolve
    // it again against the copy to find the exact item to delete.
    if (copy !== source && item === value) {
      item = findItem(copy, value);
      if (item === missing) return false;
    }
    recordDelete(target, item);
    if (target.setMap) target.setMap.delete(item);
    return copy.delete(item);
  },
  forEach(this: any, callback: any, thisArg?: any) {
    for (const value of setMethods.values.call(this))
      callback.call(thisArg, value, value, this);
  },
});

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
