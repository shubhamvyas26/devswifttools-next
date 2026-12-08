import { defineCloudflareConfig } from '@opennextjs/cloudflare'

// No incremental cache binding (no R2 bucket), matching what production has run with so far.
export default defineCloudflareConfig({})
