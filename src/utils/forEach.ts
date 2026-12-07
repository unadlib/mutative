import { DraftType } from '../interface';
import { getType } from './draft';

export function forEach<T extends object>(
  target: T,
  iter: (key: string | number | symbol, value: any, source: T) => void
) {
  const type = getType(target);
  if (type === DraftType.Object) {
    const names = Object.getOwnPropertyNames(target);
    for (let index = 0; index < names.length; index += 1) {
      const key = names[index];
      iter(key, (target as any)[key], target);
    }
    const symbols = Object.getOwnPropertySymbols(target);
    for (let index = 0; index < symbols.length; index += 1) {
      const key = symbols[index];
      iter(key, (target as any)[key], target);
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
