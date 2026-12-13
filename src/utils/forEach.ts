import { DraftType } from '../interface';
import { getType } from './draft';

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
