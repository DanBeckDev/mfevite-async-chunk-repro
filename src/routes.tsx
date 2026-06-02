import { lazy } from 'react'

// Sibling chunk — statically imported by ./router. This chunk DOES
// have `dynamicImports` entries pointing at each ./pages/* module,
// but the plugin's matcher never visits this chunk under the
// './router' expose's matchKey, because this chunk's module path
// isn't the one listed in `exposes['./router'].import`.
//
// Multiple lazy() page declarations + the heavy createRoutes scaffold
// below mimic the real-world shape (netbox/settings) that gives
// Rollup a reason to keep this module in its own chunk instead of
// inlining it into the small expose-entry chunk.
const AdminPage = lazy(() => import('./pages/admin'))
const HostnamesPage = lazy(() => import('./pages/hostnames'))
const PrefixesPage = lazy(() => import('./pages/prefixes'))
const ApiKeysPage = lazy(() => import('./pages/api-keys'))
const SettingsPage = lazy(() => import('./pages/settings'))
const ProfilePage = lazy(() => import('./pages/profile'))

// Heavy-ish scaffold so the routes module has more shape than the
// expose entry. Matches the real-world route config pattern (error
// boundaries, helpers, path-prefixing) found in netbox/settings.
const createRouteScaffold = (label: string, element: React.ReactElement) => ({
  path: label,
  element,
  errorElement: <div>error rendering {label}</div>,
  handle: { breadcrumb: label.replace(/^\//, '').replace(/-/g, ' ') },
  loader: async () => ({ scaffold: 'loaded', label }),
})

export const routes = [
  createRouteScaffold('/admin', <AdminPage />),
  createRouteScaffold('/hostnames', <HostnamesPage />),
  createRouteScaffold('/prefixes', <PrefixesPage />),
  createRouteScaffold('/api-keys', <ApiKeysPage />),
  createRouteScaffold('/settings', <SettingsPage />),
  createRouteScaffold('/profile', <ProfilePage />),
]
