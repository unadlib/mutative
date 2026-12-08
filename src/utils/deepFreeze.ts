import { DraftType, ProxyDraft } from '../interface';
import { getType, isDraft, setItemValue } from './draft';
import { die, ErrorCode } from '../error';

const propIsEnum = Object.prototype.propertyIsEnumerable;

function throwFrozenError() {
  die(ErrorCode.CannotModifyFrozenObject);
}

// Non-objects (including functions), already-frozen objects, drafts, and typed
// arrays/DataViews (which throw when non-empty and cannot freeze their backing
// buffer) are left as they are.
function canFreeze(value: any) {
  return (
    typeof value === 'object' &&
    value !== null &&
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
  if (typeof target !== 'object' || target === null) return;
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

function freezeChecked(target: any, node?: ProxyDraft) {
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
  // Production auto-freeze: when a draft's original was already frozen, only
  // values assigned into the copy can be unfrozen, so unchanged siblings and
  // untouched elements are never walked.
  if (!__DEV__ && node && Object.isFrozen(node.original)) {
    const assigned = node.assignedMap!;
    if (assigned.size > 0) {
      assigned.forEach((isAssigned, key) => {
        if (!isAssigned) return;
        if (type === DraftType.Map) {
          deepFreeze(key);
          deepFreeze(target.get(key));
        } else if (type === DraftType.Set) {
          // Membership comes first, so an item that the copy no longer holds
          // is never inspected.
          const item = setItemValue(node, key);
          if (target.has(item) && canFreeze(item)) freezeChecked(item);
        } else if (
          type === DraftType.Array ||
          (typeof key === 'string' && propIsEnum.call(target, key))
        ) {
          deepFreeze(target[key]);
        }
      });
    }
    return;
  }
  switch (type) {
    case DraftType.Map:
      for (const [key, value] of target) {
        if (__DEV__) {
          visitDev(key, key);
          visitDev(value, key);
        } else {
          deepFreeze(key);
          deepFreeze(value);
        }
      }
      break;
    case DraftType.Set:
      for (const value of target) {
        if (__DEV__) {
          visitDev(value, value);
        } else {
          deepFreeze(value);
        }
      }
      break;
    case DraftType.Array:
      for (let index = 0; index < target.length; index += 1) {
        if (__DEV__) {
          visitDev(target[index], index);
        } else {
          deepFreeze(target[index]);
        }
      }
      break;
    default: {
      // ignore non-enumerable or symbol properties
      const names = Object.keys(target);
      for (let index = 0; index < names.length; index += 1) {
        if (__DEV__) {
          const name = names[index];
          visitDev(target[name], name);
        } else {
          deepFreeze(target[names[index]]);
        }
      }
    }
  }
}

/**
 * Production auto-freeze: freeze each modified draft copy in bottom-up order.
 */
export function freezeDraftCopies(drafts: ProxyDraft[]) {
  for (let i = 0; i < drafts.length; i += 1) {
    const node = drafts[i];
    if (canFreeze(node.copy)) freezeChecked(node.copy, node);
  }
}

export function deepFreeze(target: any) {
  if (__DEV__) {
    if (!canFreeze(target)) return;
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
    return;
  }
  if (canFreeze(target)) freezeChecked(target);
}
