import { type ProxyDraft, DraftType } from '../interface';
import { iteratorPrototype, iteratorSymbol } from '../constant';
import { assertDraftActive, getProxyDraft, latest, iterateSet } from './draft';
import { ensureShallowCopy } from './copy';
import { prepareCopy } from './mark';

// Map iteration yields entries, while Set iteration and keys() yield values.
export function collectionMethods(
  read: (target: ProxyDraft, key: any) => any,
  set: boolean
): Record<PropertyKey, Function> {
  function values(this: any) {
    return iterator(this, false);
  }
  function entries(this: any) {
    return iterator(this, true);
  }
  // A Map iterates keys and resolves values lazily. A Set iterates its copy,
  // where the item itself stands for both parts of an entry.
  function iterator(self: any, entries: boolean) {
    const target = getProxyDraft(self)!;
    if (set) ensureShallowCopy(target);
    const keys = set ? iterateSet(target.copy!) : latest(target).keys();
    return {
      __proto__: iteratorPrototype,
      next: () => {
        const result = keys.next();
        if (result.done) return result;
        assertDraftActive(target);
        const key = result.value;
        const value = read(target, key);
        return {
          done: false,
          value: entries ? [set ? value : key, value] : value,
        };
      },
    } as unknown as IterableIterator<any>;
  }

  return Object.assign(Object.create(null), {
    clear: clearCollection,
    values,
    entries,
    keys: set
      ? values
      : function (this: any) {
          return latest(getProxyDraft(this)!).keys();
        },
    [iteratorSymbol]: set ? values : entries,
  });
}

// Only members of the original collection need a removal patch.
export function recordDelete(target: ProxyDraft, key: any) {
  if (target.original.has(key)) target.assignedMap!.set(key, false);
  else target.assignedMap!.delete(key);
}

function clearCollection(this: any) {
  const target = getProxyDraft(this)!;
  if (!latest(target).size) return;
  const copy = prepareCopy(target);
  const assigned = (target.assignedMap = new Map());
  if (target.type === DraftType.Set) {
    // Use the same members as Set patch generation, even for subclasses.
    for (const item of iterateSet(target.original)) assigned.set(item, false);
  } else {
    for (const [key] of target.original) assigned.set(key, false);
  }
  if (target.setMap) target.setMap.clear();
  copy.clear();
}
