export const hasOwn = Object.prototype.hasOwnProperty;

export function hasObjectPrototype(value: object) {
  return Object.getPrototypeOf(value) === Object.prototype;
}

export function has(target: object, key: PropertyKey) {
  return target instanceof Map ? target.has(key) : hasOwn.call(target, key);
}

export function getDescriptor(target: object, key: PropertyKey) {
  if (key in target) {
    let prototype = Reflect.getPrototypeOf(target);
    while (prototype) {
      const descriptor = Reflect.getOwnPropertyDescriptor(prototype, key);
      if (descriptor) return descriptor;
      prototype = Reflect.getPrototypeOf(prototype);
    }
  }
  return;
}

/**
 * Whether `concat` and the array methods treat `array` like any array: no
 * subclass, and no own `constructor` or `Symbol.isConcatSpreadable` that
 * changes what `concat` creates.
 */
export function isPlainArray(array: any[]) {
  return (
    !hasOwn.call(array, 'constructor') &&
    !hasOwn.call(array, Symbol.isConcatSpreadable) &&
    Object.getPrototypeOf(array) === Array.prototype
  );
}

// Named array properties stay at their keys when native methods move elements.
export function arrayDraftKey(key: string | number | symbol) {
  if (typeof key !== 'string') return key;
  // Array indices are canonical uint32 strings, excluding 2^32 - 1.
  // eslint-disable-next-line no-bitwise
  const index = Number(key) >>> 0;
  return index < 0xffffffff && String(index) === key ? index : key;
}
