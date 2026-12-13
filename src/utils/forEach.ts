import { DraftType } from '../interface';
import { getType } from './draft';

export function forEach<T extends object>(
  target: T,
  iter: (key: string | number | symbol, value: any, source: T) => void
) {
  const type = getType(target);
  if (type === DraftType.Object) {
    const visit = (key: string | symbol) =>
      iter(key, (target as any)[key], target);
    Object.getOwnPropertyNames(target).forEach(visit);
    Object.getOwnPropertySymbols(target).forEach(visit);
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
