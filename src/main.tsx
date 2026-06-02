// Standalone entry — imports routes directly (NOT via ./router) so
// `./routes` has TWO consumers: this HTML entry and the federated
// `./router` expose. Two consumers forces Rollup to split routes.tsx
// into its own chunk instead of merging it into the router-expose
// chunk. This matches the real-world shape used by federated remotes
// that support both standalone and federated modes (e.g. settings's
// main.tsx + routes/index.tsx both importing from routes/config.tsx).
import { createRoot } from 'react-dom/client'

import { routes } from './routes'

createRoot(document.getElementById('root')!).render(<pre>{JSON.stringify(routes.map((r) => r.path))}</pre>)
