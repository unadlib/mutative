import { DraftType, FrozenData, ProxyDraft } from '../interface';
import {
  get,
  isObject,
  getType,
  isDraft,
  iterateSet,
  setItemValue,
} from './draft';

import { die, ErrorCode } from '../error';

type Copies = Map<object, ProxyDraft>;

function throwFrozenError() {
  die(ErrorCode.CannotModifyFrozenObject);
}

// Non-objects (including functions), already-frozen objects, drafts, and typed
// arrays/DataViews (which throw when non-empty and cannot freeze their backing
// buffer) are left as they are.
function canFreeze(value: any) {
  return (
    isObject(value) &&
    !Object.isFrozen(value) &&
    !isDraft(value) &&
    !ArrayBuffer.isView(value)
  );
}

let devStack: any[] | undefined;
let devKeys: any[] | undefined;

// Development builds check frozen objects too: an object is frozen before the
// values it holds, so meeting it again while they are walked finds a circular
// reference. Functions are left as they are, as production builds leave them.
function visitDev(target: any, subKey: any) {
  if (!isObject(target)) return;
  // A cycle is an object that holds itself through its values. The copy of a
  // changed draft is a different object from its original, so a copy that
  // holds its original, as `draft.prev = original(draft)` makes it, is no
  // cycle, and neither is a shared object reached through another path.
  const index = devStack!.indexOf(target);
  if (index !== -1) {
    if (devStack![0] === target) {
      throw new Error(`Forbids circular reference`);
    }
    throw new Error(
      `Forbids circular reference: ~/${devKeys!
        .slice(0, index)
        .map((key, index) => {
          if (typeof key === 'symbol') return `[${key.toString()}]`;
          const parent = devStack![index];
          if (
            typeof key === 'object' &&
            (parent instanceof Map || parent instanceof Set)
          )
            return Array.from(parent.keys()).indexOf(key);
          return key;
        })
        .join('/')}`
    );
  }
  if (!canFreeze(target)) return;
  devStack!.push(target);
  devKeys!.push(subKey);
  freezeChecked(target);
  devStack!.pop();
  devKeys!.pop();
}

// Data identifies a verified narrow record. CacheCopy marks a dense array
// or a record whose width must be checked before copying it. Wide marked
// instances may instead store a plain template. Keys are weak so that old
// snapshots can be collected.
export const frozenData = new WeakMap<object, FrozenData | object>();

export function freezeChanges(
  state: any,
  changes: ProxyDraft[],
  direct: boolean
) {
  if (direct) {
    // Every modified child stayed at its key. Finalization gave us the
    // children before their parents, so no index or second walk is needed.
    for (const node of changes) freezeChecked(node.copy, undefined, node);
    return;
  }
  const copies: Copies = new Map();
  for (const node of changes) {
    copies.set(node.copy, node);
    // A Map or Set may hold a changed child without assigning it. Only
    // update the assignment log after patch generation has finished.
    const { parent, key } = node;
    if (
      parent &&
      parent.type >= DraftType.Map &&
      !parent.assignedMap!.has(key)
    ) {
      parent.assignedMap!.set(key, true);
    }
  }
  deepFreeze(state, copies);
}

function freezeChecked(
  target: any,
  copies?: Copies,
  node = !__DEV__ && copies && copies.get(target)
) {
  const type = node ? node.type : getType(target);
  // Like other objects, a Map or Set is frozen before its contents, so that a
  // later freeze skips it and a circular reference ends the walk. Freezing
  // leaves its entries mutable, which the guards installed first prevent.
  if (type === DraftType.Map) {
    target.set = target.clear = target.delete = throwFrozenError;
  } else if (type === DraftType.Set) {
    target.add = target.clear = target.delete = throwFrozenError;
  }
  Object.freeze(target);
  if (
    node &&
    (node.frozenData ||
      (type >= DraftType.Map && Object.isFrozen(node.original)))
  ) {
    // A length change or an assignment past the end can expose a hole.
    // Only remember copies whose data properties are still guaranteed.
    if (
      node.frozenData === FrozenData.CacheCopy &&
      (!node.arrayState || node.arrayState.dense !== false)
    ) {
      frozenData.set(target, FrozenData.CacheCopy);
    }
    // Read the final positions of child drafts. An array operation can move
    // a child, and a later deletion can remove it from either container.
    const visit = (key: PropertyKey) => {
      if (typeof key === 'symbol') return;
      const value = get(target, key);
      if (copies!.has(value)) deepFreeze(value, copies);
    };
    if (copies && node.child) visit(node.childKey);
    const children = node.children;
    if (copies && children) {
      for (const key of children.indices || children.keys()) visit(key);
    }
    if (node.assignedMap!.size)
      node.assignedMap!.forEach((assigned, key) => {
        if (!assigned) return;
        if (type === DraftType.Map) {
          if (!node.original.has(key)) deepFreeze(key, copies);
          deepFreeze(target.get(key), copies);
        } else if (type === DraftType.Set) {
          const item = setItemValue(node, key);
          if (target.has(item)) deepFreeze(item, copies);
        } else if (typeof key === 'string') {
          deepFreeze(get(target, key), copies);
        }
      });
    return;
  }
  const frozen = node && Object.isFrozen(node.original);
  const visit = (value: any, key: any) => {
    if (__DEV__) visitDev(value, key);
    // A getter can produce a fresh value when a frozen object is copied.
    // Check the original descriptor first, without invoking the getter again
    // or inspecting an untouched value through its proxy.
    else if (isObject(value)) {
      const previous =
        frozen && Reflect.getOwnPropertyDescriptor(node.original, key);
      if (!previous || previous.value !== value) deepFreeze(value, copies);
    }
  };
  if (type === DraftType.Map) {
    for (const [key, value] of target) {
      visit(key, key);
      visit(value, key);
    }
  } else if (type === DraftType.Set) {
    for (const value of iterateSet(target)) visit(value, value);
  } else if (type === DraftType.Array) {
    for (let index = 0; index < target.length; index++)
      visit(target[index], index);
  } else {
    for (const key of Object.keys(target)) visit(target[key], key);
  }
}

export function deepFreeze(target: any, copies?: Copies) {
  if (!canFreeze(target)) return;
  if (__DEV__) {
    const prevStack = devStack;
    const prevKeys = devKeys;
    devStack = [target];
    devKeys = [];
    try {
      freezeChecked(target);
    } finally {
      devStack = prevStack;
      devKeys = prevKeys;
    }
  } else {
    freezeChecked(target, copies);
  }
}
