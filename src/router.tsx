// The matched expose entry — `exposes['./router']` in vite.config.ts.
//
// The bug: this file does NOT contain any `import()` call. Its only
// connection to the lazy admin page is a STATIC re-export of `routes`
// from `./routes`. That static-import edge takes the lazy() call out
// of this chunk and into a sibling.
//
// @module-federation/vite's processModuleAssets (cssModuleHelpers.ts:188)
// only inspects this matched chunk's own dynamicImports — which is []
// because the dynamic edge lives in the sibling routes.tsx chunk.

export { routes } from './routes'
