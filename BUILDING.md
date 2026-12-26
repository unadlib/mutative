# Building and validating Mutative

Use Node.js 22 or 24 for development and the pnpm version declared in `package.json`. The published library's Node.js runtime requirement is separate from the build toolchain requirement.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm size
pnpm test:package
pnpm test:build-watch
pnpm type-check
pnpm test:api-docs
pnpm test
pnpm lint
pnpm format --check
```

## Correctness before timing

An optimization should preserve the documented behavior of the draft. Start with a small recipe that would fail if the optimization changed the result. For array operations, compare the optimized method with the proxy path and use ordinary JavaScript on an independent copy to check the final data. If user code can observe a difference, narrow the optimization or keep the proxy path.

- Check the original data, the next state and which references stay shared. Include return values and thrown errors when they are observable.
- For changes that affect patches, check the result with and without patch generation. Apply forward patches to the original and inverse patches to the next state. Exercise both frozen and unfrozen inputs where relevant.
- Keep regressions reproducible. When a case comes from another library, include its version and settings. Keep the test when the issue is fixed and update the comparison.

The [array sequence tests](./test/array-methods-sequences.test.ts) and [method comparisons](./test/array-methods-parity.test.ts) show both techniques. The [correctness guide](./website/content/docs/getting-started/correctness.mdx) explains what they cover.

```sh
pnpm test test/array-methods-sequences.test.ts test/array-methods-parity.test.ts
pnpm test test/immer-array-methods.test.ts test/immer-non-support.test.ts
pnpm benchmark:immer:check
```

The last command checks the benchmark workloads without timing them. Use the [benchmark guide](./perf-testing/README.md) to measure the affected workloads and record any slower cases.

## Dependency security

The root project and `website/` have separate lockfiles. Run `pnpm audit:dependencies` to audit both, including development dependencies and all advisory severities. The Dependency Security workflow checks frozen installs and audits both graphs on dependency changes and weekly for newly published advisories. The npm release workflow and website deployment command also audit their respective dependencies before publishing. Registry failures fail the check; no advisories are ignored.

Prefer compatible upstream releases and refreshed transitive dependencies. If an upstream package pins a vulnerable version, keep any override scoped to that parent and document when to remove it in `pnpm-workspace.yaml`. The website currently overrides `serve@14.2.6`'s exact `compression` pin. Website version-update PRs remain disabled, but security-update PRs are allowed; do not replace that policy with a wildcard dependency ignore.

`pnpm test:coverage` generates local coverage reports without sending data to a service. The main-branch Coveralls workflow uploads `coverage/lcov.info` once through the pinned official action using `GITHUB_TOKEN`; the legacy npm CLI and its unmaintained `request` dependency are not needed.

The published library has no production dependencies. The website's static export does not run a Next.js server or its image optimizer on GitHub Pages, but the development and build tools must still receive security updates. Historical size and performance reports retain the versions used for those measurements; the current consumer-bundler version and size baseline live in `package.json` and `scripts/build-size-baseline.json`.

## Build pipeline

`tsdown.config.mjs` produces the existing CJS, ESM and UMD entry points. The pipeline deliberately retains two parts of the previous build:

- `scripts/build-plugins.mjs` compiles TypeScript as one program, once for all seven bundles. This retains cross-module const-enum inlining and TypeScript's ES2018 transformations, so object spread stays native and V8 can clone objects in one step. Emitted JavaScript and source maps stay in memory.
- Production CJS, UMD and ESM bundles use Terser, with top-level optimization for CJS and three compression passes. tsdown's built-in minification is disabled.

tsdown performs module bundling. Its output explicitly retains strict mode and omits namespace `Symbol.toStringTag` markers, matching the former output contract. Strict mode matters for behavior such as throwing when mutable patch application attempts to write to a frozen object.

The CJS and UMD bundles fix `__DEV__` at build time, and `dist/index.js` selects the CJS development or production bundle from `process.env.NODE_ENV`. The ESM bundles that bundlers resolve, `mutative.esm.js` and `mutative.esm.mjs`, leave the choice to the consumer: every development check is `process.env.NODE_ENV !== "production"`, which bundlers replace, so production bundles drop the development messages, warnings and checks. The checks do not go through a constant read once, because webpack then keeps the development code of namespace imports and dynamic `import()`. They must also stay unguarded: with a `typeof process !== 'undefined'` guard, esbuild and Terser keep the development code. A `process.env` read takes about 170 ns in Node.js 24, and some checks run for every draft or frozen value, so the `node` import condition resolves `dist/index.mjs`, which takes the exports object of the CJS entry as its default import and exports its functions by name: Node.js reads the variable once, and `import` and `require` share one instance. A re-export by name, `export { create } from './index.js'`, would need Node.js 14.13, the first version that detects the names a CommonJS module exports, while `engines` allows 14.0. Browsers that load an ESM file without a bundler have no `process`; `mutative.esm.production.min.mjs` is a minified production build for them that does not read it.

Bundlers that target Node.js resolve the same CJS entry, for example esbuild with `platform: 'node'`, or tsup when it bundles dependencies. Unless they define `process.env.NODE_ENV`, its selector keeps both CJS bundles: a minified esbuild 0.24.0 bundle that imports `create` grows from 26.8 KB to 58.0 KB, or from 8.8 KB to 13.4 KB with Brotli. webpack in production mode defines the variable and keeps only the production bundle. Server bundles rarely mind the size; defining `process.env.NODE_ENV` as `production`, or leaving Mutative external, avoids it.

`tsc` emits the declaration tree, and `scripts/write-package-entries.mjs` writes the CJS environment selector, the Node.js ESM entry and the ESM declaration facade. It fails if the CJS bundle sets `__esModule`: bundlers that follow that convention would then import `exports.default` through the Node.js ESM entry. Source maps compose through TypeScript, tsdown and Terser to the shipped `src/*.ts` files.

`pnpm build:analyze` runs the same build and creates the ESM bundle analysis report in `stats.html`.

## Size checks

`pnpm size` runs both checks below, including in push, pull request and release workflows:

1. `size-limit` bundles what a consumer imports with webpack in production mode and checks its Brotli size against the limit in `package.json`: all exports of the production CJS artifact, and `create` and all exports of the ESM entry. Each check names its imports: without them, webpack drops the unused exports of the entry and measures only module initialization. Each limit is the size at its last refresh plus 1%, rounded up to 0.1 kB.
2. `pnpm size:compare` compares the build with the measurements of a reference revision in `scripts/build-size-baseline.json`, the revision of the last change that accepted a size difference.

The baseline comparison measures:

- All seven JavaScript artifacts, using raw bytes, gzip level 9 and Brotli.
- ESM import and production CJS require consumers using the declared package entry points. Each mode covers `create`, patch generation/application and the complete API. The imports are used so bundlers cannot discard the application.
- Consumer bundles produced by a pinned esbuild version, with identical ES2018 targets, minification and production environment definitions.

Every measurement must stay within **both 1% and 64 bytes** of its baseline; the smaller allowance applies. This tolerates minor code-generation differences while preventing a substantial regression from being hidden by a larger absolute limit. It does not promise byte-identical output. `size-limit` reports the result of its own bundling pipeline, so its numbers are not interchangeable with direct artifact gzip sizes or the consumer measurements.

To measure an already-built checkout without changing any baseline:

```sh
node scripts/check-build-size.mjs --measure /path/to/checkout
```

To apply the committed baseline checks to another built checkout:

```sh
node scripts/check-build-size.mjs --check /path/to/checkout
```

The reference revision and build commands are recorded in the baseline JSON. To reproduce it, check that revision out into a separate worktree, install with its frozen lockfile, build it, and run `--measure` from the current checkout. This uses the same pinned consumer bundler for both builds.

A change that legitimately grows the build, such as a fix, a feature or a measurement-tool upgrade, refreshes the baseline. Review the raw, compressed and consumer deltas, update the reference metadata and measurements together, and explain the accepted change in the commit. Normal builds and checks never update the baseline automatically.

## Package checks

`pnpm test:package` requires a completed build. It validates the file manifest, production error-code and warning stripping, the per-check environment comparisons of the ESM bundles, and source-map paths and locations. It then packs and installs the tarball in a temporary consumer, runs publint and Are the Types Wrong, and exercises CJS, ESM, browser UMD, NodeNext and Bundler type resolution. The runtime checks include strict-mode behavior and confirm that CJS and Node.js ESM print warnings in development and not in production, and that Node.js `import` and `require` share one instance. An esbuild bundle of the ESM entry must keep the development messages in development and drop them in production, and an esbuild bundle for Node.js, which resolves the Node.js ESM entry, must run with all exports. Temporary consumer files are removed after the check.

After changing the compiler or minifier, run these checks as well as the source tests. Source tests alone do not exercise the published JavaScript artifacts.

`scripts/check-minimum-node.mjs` checks a packed tarball on the oldest Node.js version that `engines` allows and fails on any other version. It installs the tarball with that version's npm and, in development and production, loads the CJS entry with `require` and the Node.js ESM entry with static and dynamic `import`, checks that both expose the same functions of one instance, and runs a short runtime test of objects, native array methods, Map and Set drafts, auto-freeze, patches, strict mode, marks and async recipes. It is written for Node.js 14.0, without `node:` specifiers, `assert/strict` or top-level `await`. CI builds and packs with Node.js 24 and runs it with Node.js 14.0.0. To run it locally, put a Node.js 14.0 binary and its npm first on `PATH`:

```sh
pnpm pack --pack-destination /tmp
PATH=/path/to/node-v14.0.0/bin:$PATH node scripts/check-minimum-node.mjs /tmp/mutative-*.tgz
```

## API docs

`docs/` holds the API reference that TypeDoc generates from the TSDoc comments and exported types of `src/index.ts`, with the options in `typedoc.json`. Run `pnpm build:doc` after changing them. `pnpm test:api-docs` generates the reference in a temporary directory and fails when `docs/` differs from it; push and pull request workflows run this check. The reference links no source lines, so it changes only with the comments and types that it documents.

## Watch regression checks

`pnpm test:build-watch` starts tsdown in watch mode against a temporary TypeScript project. It verifies both CJS and ESM output after source edits, cross-file const-enum changes, a type error followed by recovery, and the addition and subsequent modification of a dependency. It checks executed output, not just rebuild messages. The watcher and temporary files are cleaned up on success or failure. Push, pull request and release workflows run this check.

The TypeScript plugin watches the program's source and configuration inputs. Each output variant holds its own compilation snapshot during a build; completed compilations are shared until an input changes. Dependencies whose imports were erased by const-enum inlining are also watched and invalidate their consumers.
