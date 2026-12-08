import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

// Serve build-time prerendered pages from Workers static assets. Learn and interview pages
// read content/learn from disk, which exists at build time but not inside the Worker.
// Read-only: pages are not revalidated after deploy.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
})
