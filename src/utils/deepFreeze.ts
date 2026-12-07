import { DraftType, FinalizeCallback, ProxyDraft } from '../interface';
import { getType, isDraft } from './draft';
import { die, ErrorCode } from '../error';

const propIsEnum = Object.prototype.propertyIsEnumerable;

function throwFrozenError() {
  die(ErrorCode.CannotModifyFrozenObject);
}

// Development builds check frozen objects too: an object is frozen before the
// values it holds, so meeting it again while they are walked finds a circular
// reference. Functions are left as they are, as production builds leave them.
function isFreezable(value: any) {
  return (
    typeof value === 'object' &&
    value !== null &&
    (__DEV__ || !Object.isFrozen(value))
  );
}

function freezeShallow(target: any, type: DraftType) {
  if (type === DraftType.Map) {
    target.set = target.clear = target.delete = throwFrozenError;
  } else if (type === DraftType.Set) {
    target.add = target.clear = target.delete = throwFrozenError;
  }
  Object.freeze(target);
}

/**
 * Production auto-freeze: freeze each modified draft copy bottom-up. When a
 * draft's original was already frozen, only values assigned into the copy can
 * be unfrozen, so unchanged siblings and untouched elements are never walked.
 */
export function freezeDraftCopies(drafts: (ProxyDraft | FinalizeCallback)[]) {
  for (let i = drafts.length - 1; i >= 0; i -= 1) {
    const node = drafts[i];
    if (typeof node !== 'function' && node.operated) {
      const copy = node.copy;
      if (
        typeof copy === 'object' &&
        copy !== null &&
        !Object.isFrozen(copy) &&
        !isDraft(copy) &&
        !ArrayBuffer.isView(copy)
      ) {
        const type = node.type;
        if (!Object.isFrozen(node.original)) {
          deepFreeze(copy);
        } else {
          const assigned = node.assignedMap;
          if (assigned !== undefined && assigned.size > 0) {
            if (type === DraftType.Map) {
              assigned.forEach((isAssigned, key) => {
                if (isAssigned) {
                  if (key !== copy && isFreezable(key)) deepFreeze(key);
                  const value = copy.get(key);
                  if (value !== copy && isFreezable(value)) deepFreeze(value);
                }
              });
            } else if (type === DraftType.Set) {
              assigned.forEach((isAssigned, item) => {
                if (
                  isAssigned &&
                  item !== copy &&
                  copy.has(item) &&
                  isFreezable(item)
                ) {
                  deepFreeze(item);
                }
              });
            } else if (type === DraftType.Array) {
              assigned.forEach((isAssigned, key) => {
                if (isAssigned && key !== 'length') {
                  const value = copy[key];
                  if (value !== copy && isFreezable(value)) deepFreeze(value);
                }
              });
            } else {
              assigned.forEach((isAssigned, key) => {
                if (
                  isAssigned &&
                  typeof key === 'string' &&
                  propIsEnum.call(copy, key)
                ) {
                  const value = copy[key];
                  if (value !== copy && isFreezable(value)) deepFreeze(value);
                }
              });
            }
          }
          freezeShallow(copy, type);
        }
      }
    }
  }
}

export function deepFreeze(
  target: any,
  subKey?: any,
  stack?: any[],
  keys?: any[]
) {
  if (__DEV__) {
    stack = stack ?? [];
    keys = keys ?? [];
    // A cycle is an object that holds itself through its values. The copy of a
    // changed draft is a different object from its original, so a copy that
    // holds its original, as `draft.prev = original(draft)` makes it, is no
    // cycle, and neither is a shared object reached through another path.
    if (stack.length > 0) {
      const index = stack.indexOf(target);
      if (target && typeof target === 'object' && index !== -1) {
        if (stack[0] === target) {
          throw new Error(`Forbids circular reference`);
        }
        throw new Error(
          `Forbids circular reference: ~/${keys
            .slice(0, index)
            .map((key, index) => {
              if (typeof key === 'symbol') return `[${key.toString()}]`;
              const parent = stack![index];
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
      stack.push(target);
      keys.push(subKey);
    } else {
      stack.push(target);
    }
  }
  // Non-objects (including functions), already-frozen objects, drafts, and
  // typed arrays/DataViews (which throw when non-empty and cannot freeze their
  // backing buffer) are left as they are.
  if (
    typeof target !== 'object' ||
    target === null ||
    Object.isFrozen(target) ||
    isDraft(target) ||
    ArrayBuffer.isView(target)
  ) {
    if (__DEV__) {
      stack!.pop();
      keys!.pop();
    }
    return;
  }
  const type = getType(target);
  // Like other objects, a Map or Set is frozen before its contents, so that a
  // later freeze skips it and a circular reference ends the walk. Freezing
  // leaves its entries mutable, which the guards installed first prevent.
  switch (type) {
    case DraftType.Map:
      target.set = target.clear = target.delete = throwFrozenError;
      Object.freeze(target);
      for (const [key, value] of target) {
        if (isFreezable(key)) deepFreeze(key, key, stack, keys);
        if (isFreezable(value)) deepFreeze(value, key, stack, keys);
      }
      break;
    case DraftType.Set:
      target.add = target.clear = target.delete = throwFrozenError;
      Object.freeze(target);
      for (const value of target) {
        if (isFreezable(value)) deepFreeze(value, value, stack, keys);
      }
      break;
    case DraftType.Array:
      Object.freeze(target);
      for (let index = 0; index < target.length; index += 1) {
        const value = target[index];
        if (isFreezable(value)) deepFreeze(value, index, stack, keys);
      }
      break;
    default: {
      Object.freeze(target);
      // ignore non-enumerable or symbol properties
      const names = Object.keys(target);
      for (let index = 0; index < names.length; index += 1) {
        const name = names[index];
        const value = target[name];
        if (isFreezable(value)) deepFreeze(value, name, stack, keys);
      }
    }
  }
  if (__DEV__) {
    stack!.pop();
    keys!.pop();
  }
}
