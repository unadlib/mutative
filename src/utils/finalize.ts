import { DraftType, Finalities, Patches, ProxyDraft } from '../interface';
import {
  getPath,
  get,
  getProxyDraft,
  getValue,
  getType,
  finalValue,
  isObject,
  isDraftable,
  iterateSet,
  hasOtherDrafts,
  set,
} from './draft';
import { dataValues, forEach } from './forEach';

// Replace drafts in a Set without moving the updated items to the end.
export function replaceSetItems(set: Set<any>, replacements: Map<any, any>) {
  const items = Array.from(iterateSet(set));
  set.clear();
  items.forEach((item) =>
    set.add(replacements.has(item) ? replacements.get(item) : item)
  );
}

// An assignment can hold the root itself or drafts of another producer,
// even when this producer has created no child drafts.
function handleValue(
  target: any,
  finalities: Finalities,
  options: ProxyDraft['options'],
  external = false
) {
  if (!external) {
    const seen = finalities.handledSet;
    if (
      (seen && seen.has(target)) ||
      Object.isFrozen(target) ||
      !isDraftable(target, options)
    )
      return;
    if (seen) seen.add(target);
  }
  let setMap: Map<any, any> | undefined;
  let owners: Set<Finalities> | undefined;
  const visit = (key: PropertyKey, value: any) => {
    if (!isObject(value)) return;
    const draft = getProxyDraft(value);
    if (!external) {
      finalities.handledSet ||= new Set([target]);
      if (!draft) return handleValue(value, finalities, options);
      const owner = draft.finalities;
      if (owner !== finalities && (!owners || !owners.has(owner))) {
        // Resolve all slots of this owner in one pass when it finishes.
        // This preserves later writes and rebuilds a Set only once per owner.
        (owners ||= new Set()).add(owner);
        externalWrites(owner, finalities).push(() =>
          handleValue(target, owner, options, true)
        );
      }
    }
    if (draft && draft.finalities === finalities) {
      const updated = finalValue(draft);
      if (target instanceof Set) (setMap ||= new Map()).set(key, updated);
      else set(target, key, updated);
    }
  };
  // A lone root used to skip the walk. Keep getters out of that path,
  // including when looking up the remaining references to an outer draft.
  if (
    (external || finalities.revoke.length === 1) &&
    getType(target) < DraftType.Map
  )
    dataValues(target, visit);
  else forEach(target, visit);
  if (setMap) replaceSetItems(target, setMap);
}

export type GeneratePatches = (
  proxyState: ProxyDraft,
  basePath: any[],
  patches: Patches,
  inversePatches: Patches
) => void;

// The copy of a Set draft holds its items in order, so only items that a draft
// stands for may need their final value: the Set is rebuilt in order once one
// of them differs from the item itself. The first rebuild keeps the items on
// `setMap`. With `again`, only a Set rebuilt before is rebuilt, for a draft of
// an outer producer that a nested producer's Set holds; other Sets may still
// be changing, and are rebuilt when their own producer finalizes them.
export function finalizeSetValue(target: ProxyDraft, again?: boolean) {
  // Only Set drafts have `setMap`, and an unchanged draft stands for its
  // original.
  const setMap = target.setMap;
  if (!setMap || !target.operated) return;
  let items = setMap.items;
  if (!items) {
    if (again) return;
    // Without added or deleted items, an item that the Set drafted changed,
    // unless the recipe added and deleted a draft; rebuilding then changes
    // nothing.
    let differs = target.assignedMap!.size === 0;
    if (!differs) {
      for (const [item, value] of setMap) {
        if (getValue(value) !== item) {
          differs = true;
          break;
        }
      }
    }
    if (!differs) return;
    items = setMap.items = Array.from(iterateSet(target.copy));
  }
  const copy: Set<any> = target.copy;
  copy.clear();
  items.forEach((item) => {
    const value = setMap.get(item);
    copy.add(value === undefined ? item : getValue(value));
  });
}

export function finalizePatches(
  target: ProxyDraft,
  generatePatches: GeneratePatches,
  patches?: Patches,
  inversePatches?: Patches
) {
  const shouldFinalize =
    target.operated &&
    ((target.arrayState !== null && target.arrayState.relocated) ||
      target.assignedMap!.size > 0) &&
    !target.finalized;
  if (shouldFinalize) {
    // A Map key drafted for a patch is part of its containing assignment.
    // It has no independent path in the outer producer's patches.
    if (patches && inversePatches && target.options.enablePatches) {
      const basePath = getPath(target);
      if (basePath) {
        generatePatches(target, basePath, patches, inversePatches);
      }
    }
    target.finalized = true;
  }
}

/**
 * Finalize one draft node: write the final value back into the parent's copy,
 * generate its patches and run callbacks registered for it, for example
 * because it was assigned to another location.
 */
export function finalizeNode(
  node: ProxyDraft,
  generatePatches: GeneratePatches,
  patches?: Patches,
  inversePatches?: Patches
) {
  const parent = node.parent;
  let attached = !parent;
  // A Set draft gives its items their final values before it generates its
  // patches, and also when it left its key: it then reaches its new place as
  // a value, through a callback or a value assigned there.
  finalizeSetValue(node);
  if (parent) {
    // A Set holds its child drafts in setMap, other parents in their copy.
    const copy = parent.setMap || parent.copy;
    const key = node.key!;
    const draft = get(copy, key);
    // Fast path: the node is still at its own key. Otherwise another draft
    // may have been moved here, e.g. by `reverse()`, and its value is written
    // here instead.
    attached = draft === node.proxy;
    const proxyDraft = attached ? node : getProxyDraft(draft);
    if (proxyDraft) {
      // assign the updated value to the copy object
      const updatedValue = finalValue(proxyDraft);
      // A draft generates its patches at its own node, after the nodes of its
      // child drafts, whose patches assume its original layout and so come
      // before its own. A draft found at another node's key generates them at
      // its own node, in its own producer, if it is still at its own key;
      // otherwise its value is part of the patches of the draft holding it.
      if (proxyDraft === node)
        finalizePatches(node, generatePatches, patches, inversePatches);
      // A draft of another producer, which a recipe placed here, is
      // finalized by that producer: its recipe may still change the draft.
      else if (proxyDraft.finalities === node.finalities)
        finalizeSetValue(proxyDraft);
      // final update value
      set(copy, key, updatedValue);
    }
  } else {
    // !case: handle the root draft
    finalizePatches(node, generatePatches, patches, inversePatches);
  }
  if (node.callbacks) for (const write of node.callbacks) write();
  return attached;
}

// A draft of another producer must remain live until its owner finishes,
// even if that producer makes no changes and skips node finalization.
function externalWrites(owner: Finalities, receiver: Finalities) {
  receiver.canAutoFreeze = false;
  return (owner.external ||= []);
}

export function markFinalization(target: ProxyDraft, key: any, value: any) {
  if (!isObject(value)) return;
  const proxyDraft = getProxyDraft(value);
  if (proxyDraft) {
    const foreign = proxyDraft.finalities !== target.finalities;
    const writes = foreign
      ? externalWrites(proxyDraft.finalities, target.finalities)
      : (proxyDraft.callbacks ||= []);
    writes.push(() => {
      const copy = target.setMap || target.copy;
      if (get(copy, key) === value) {
        // Drafts are finalized in reverse order of creation, so a target
        // created before this draft generates its patches after this callback
        // and they carry the value written here. A target created after it
        // has already generated its patches, which carry a snapshot of the
        // draft from `cloneIfNeeded()` in place of this value.
        if (foreign) finalizeSetValue(target, true);
        set(copy, key, finalValue(proxyDraft));
      }
    });
  } else if (!Object.isFrozen(value) && isDraftable(value, target.options)) {
    // !case: assign the non-draft value
    target.finalities.draft.push(() => {
      // The only live draft would introduce an unsupported cycle. Keep the
      // walk for development diagnostics and before freezing the result.
      if (!__DEV__ && !hasOtherDrafts() && !target.options.enableAutoFreeze)
        return;
      const copy = target.setMap || target.copy;
      if (copy && target.assignedMap!.get(key) && get(copy, key) === value) {
        handleValue(value, target.finalities, target.options);
      }
    });
  }
}
