import { DraftType } from '../interface';
import { getType } from './draft';
import { arrayDraftKey } from './proto';

// Look only at data properties. Accessors may return a different value on
// every read, and may have side effects even on otherwise untouched fields.
export function dataValues(
  value: object,
  visit: (key: PropertyKey, value: any) => void,
  payload = false
) {
  // Owners can hold a Map in any own field. In a payload, deepClone copies
  // only array indices, enumerable plain fields and all marked fields.
  const array = payload && Array.isArray(value);
  const plain = payload && Object.getPrototypeOf(value) === Object.prototype;
  for (const name of Reflect.ownKeys(value)) {
    if (!array || typeof arrayDraftKey(name) === 'number') {
      const desc = Reflect.getOwnPropertyDescriptor(value, name);
      if (desc && (!plain || desc.enumerable)) visit(name, desc.value);
    }
  }
}

export function forEach<T extends object>(
  target: T,
  iter: (key: string | number | symbol, value: any, source: T) => void
) {
  const type = getType(target);
  if (type === DraftType.Object) {
    // Visit string keys before collecting symbols. Avoid allocating a
    // callback for every record in a table returned by a recipe.
    for (let pass = 0; pass < 2; pass++) {
      const keys = pass
        ? Object.getOwnPropertySymbols(target)
        : Object.getOwnPropertyNames(target);
      for (let index = 0; index < keys.length; index++) {
        const key = keys[index];
        iter(key, (target as any)[key], target);
      }
    }
  } else if (type === DraftType.Array) {
    const array = target as any[];
    for (let index = 0; index < array.length; index += 1) {
      iter(index, array[index], target);
    }
  } else {
    (target as Map<any, any> | Set<any>).forEach((entry: any, index: any) =>
      iter(index, entry, target)
    );
  }
}
