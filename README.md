# mfevite-async-chunk-repro

Minimal reproduction for `module-federation/vite`: `mf-manifest.json`'s `exposes[*].assets.js.async` array is empty when the `import()` calls live in a sibling chunk reached via static import from the matched expose entry.

## What this shows

`@module-federation/vite`'s manifest emitter emits an empty `exposes[*].assets.js.async` array even when Vite has actually code-split the lazy modules into their own chunks.

Root cause: [`processModuleAssets` in `src/utils/cssModuleHelpers.ts`](https://github.com/module-federation/vite/blob/main/src/utils/cssModuleHelpers.ts#L188-L196) only inspects the **direct** `dynamicImports` of the matched expose chunk. Sibling chunks reachable through `chunk.imports` (the static-import graph) are never visited under that expose's `matchKey`, so their `dynamicImports` never reach the manifest.

Downstream impact: `@module-federation/runtime`'s `preloadRemote({ resourceCategory: 'all' })` has nothing to preload because the manifest's `async` array is empty. Lazy chunks get fetched on demand at navigation time instead of in parallel with the sync burst.

## Run

```bash
npm install
npm run build
cat dist/mf-manifest.json | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)['exposes'], indent=2))"
```

## Expected

The manifest should list the lazy page chunks under `./router`'s async assets:

```json
[{
  "id": "demo:router",
  "name": "router",
  "assets": {
    "js": {
      "sync": ["assets/router-<hash>.js"],
      "async": [
        "assets/admin-<hash>.js",
        "assets/hostnames-<hash>.js",
        "assets/prefixes-<hash>.js",
        "assets/api-keys-<hash>.js",
        "assets/settings-<hash>.js",
        "assets/profile-<hash>.js"
      ]
    },
    "css": { "sync": [], "async": [] }
  },
  "path": "./router"
}]
```

## Actual

```json
[{
  "id": "demo:router",
  "name": "router",
  "assets": {
    "js": {
      "sync": ["assets/router-<hash>.js"],
      "async": []
    },
    "css": { "sync": [], "async": [] }
  },
  "path": "./router"
}]
```

…despite **six lazy page chunks existing on disk** in `dist/assets/` (`admin-*.js`, `hostnames-*.js`, `prefixes-*.js`, `api-keys-*.js`, `settings-*.js`, `profile-*.js`).

## Verify the chunk graph

```bash
# Six lazy page chunks are present:
ls dist/assets/{admin,hostnames,prefixes,api-keys,settings,profile}-*.js

# But the matched ./router expose chunk has ZERO references to them:
grep -oE "(admin|hostnames|prefixes|api-keys|settings|profile)-[A-Za-z0-9_-]{8}" dist/assets/router-*.js
# (no output)

# The sibling routes-*.js chunk (statically imported by ./router) is where
# all six dynamic-import edges live:
grep -oE "(admin|hostnames|prefixes|api-keys|settings|profile)-[A-Za-z0-9_-]{8}" dist/assets/routes-*.js | sort -u
# admin-*  api-keys-*  hostnames-*  prefixes-*  profile-*  settings-*
```

## Chunk graph

```
assets/router-<hash>.js   ← matched as ./router expose (re-exports `routes`)
  ↓ chunk.imports (STATIC — Rollup's chunk.imports)
assets/routes-<hash>.js   ← contains the 6 lazy() declarations
  ↓ chunk.dynamicImports (DYNAMIC — Rollup's chunk.dynamicImports)
assets/admin-<hash>.js
assets/hostnames-<hash>.js
...
```

`processModuleAssets` matches the chunk that contains `src/router.tsx` (the expose's `import` value), then iterates THAT chunk's `dynamicImports` — which is `[]` because the dynamic edges live in the sibling chunk. The sibling chunk's `dynamicImports` are never associated with the `./router` expose because the matcher doesn't walk the static-import graph.

## File structure

```
src/
├── router.tsx         ← matched as ./router expose; STATIC re-export of routes
├── routes.tsx         ← sibling; contains the 6 lazy(() => import(...)) calls
├── main.tsx           ← standalone HTML entry; imports routes directly so routes.tsx has 2 consumers (forces a chunk split)
└── pages/
    ├── admin.tsx
    ├── api-keys.tsx
    ├── hostnames.tsx
    ├── prefixes.tsx
    ├── profile.tsx
    └── settings.tsx
```

## Note on `experimentalMinChunkSize: 0`

In this minimal repro the routes module is small enough that Rollup's default chunk-merging heuristic merges it into the small expose-entry chunk (which masks the bug). The `vite.config.ts` sets `output.experimentalMinChunkSize: 0` to disable that merging so the chunk shape matches what real-world remotes produce.

In production builds with realistic dep weights (e.g. settings remotes that import a Layout, error boundaries, page components, etc.) Rollup splits the routes module on its own — no config flag needed. The flag here is purely to force the same chunk shape in a toy repro.

## Fix sketch

Walk `chunk.imports` transitively from the matched chunk and accumulate each visited chunk's `dynamicImports` as async assets under the expose's `matchKey`. ~20-line BFS in `cssModuleHelpers.ts`. Strictly additive — only adds entries to `async` arrays, never changes sync arrays. Backwards-compatible.

```ts
// in processModuleAssets, after trackAsset(filesMap, matchKey, fileName, false, 'js'):
const visited = new Set<string>()
const queue: string[] = [fileName]
while (queue.length) {
  const cur = queue.shift()!
  if (visited.has(cur)) continue
  visited.add(cur)
  const chunk = bundle[cur]
  if (!chunk || chunk.type !== 'chunk') continue

  for (const dyn of chunk.dynamicImports ?? []) {
    if (!bundle[dyn]) continue
    const isCss = isCSSFile(dyn)
    trackAsset(filesMap, matchKey, dyn, true, isCss ? 'css' : 'js')
  }
  for (const imp of chunk.imports ?? []) queue.push(imp)
}
```
