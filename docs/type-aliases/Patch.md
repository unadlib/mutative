[**mutative**](../README.md)

***

[mutative](../README.md) / Patch

# Type Alias: Patch\<P\>

> **Patch**\<`P`\> = `P` *extends* `object` ? `IPatch` & `object` : `P` *extends* `true` \| `object` ? `false` *extends* `P`\[keyof `P` & `"pathAsArray"`\] ? `IPatch` & `object` : `IPatch` & `object` : `IPatch` & `object`

An `add`, `remove` or `replace` operation at a path, as `create()` generates
it with `enablePatches` and `apply()` applies it. The path is an array of
keys, or a JSON Pointer string with `pathAsArray: false`; a `pathAsArray`
that may be `false`, such as one typed `boolean`, gives either.

## Type Parameters

### P

`P` *extends* [`PatchesOptions`](PatchesOptions.md) = `any`
