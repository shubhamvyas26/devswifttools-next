// Display names for data/blogs folders. Folder names stay as-is so URLs don't change.
import type { BlogStructure } from './blog-utils';

const LABELS: Record<string, string> = {
  'aPI_design_&_application_protocols': 'API design & protocols',
  application_transport_protocols: 'Application & transport protocols',
  authentication_authorization_layer: 'Authentication & authorization',
  banking: 'Banking',
  cache: 'Caching',
  cheat_sheet: 'Cheat sheets',
  cloud_system: 'Cloud systems',
  concurreny_patterns: 'Concurrency patterns',
  'containers_&_orchestration': 'Containers & orchestration',
  database: 'Databases',
  design_principal: 'Design principles',
  Distributed_systems: 'Distributed systems',
  domain: 'Domain design',
  dSA: 'DSA',
  Go: 'Go',
  HLD: 'HLD',
  'infrastructure_&_distributed_systems': 'Infrastructure & distributed systems',
  JavaScript: 'JavaScript',
  lLD: 'LLD',
  modeling: 'Data modeling',
  network_fundamentals: 'Network fundamentals',
  networking: 'Networking',
  NodeJS: 'Node.js',
  performance: 'Performance',
  Programming: 'Programming',
  protocols: 'Protocols',
  scenario_based: 'Scenario-based',
  security: 'Security',
  sQL: 'SQL',
};

export const label = (folder: string): string =>
  LABELS[folder] ?? folder.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export type TopicStop = { id: string; title: string; count: number; categories: { id: string; title: string }[] };

export function topicStops(s: BlogStructure): TopicStop[] {
  return Object.entries(s)
    .map(([id, cats]) => ({
      id,
      title: label(id),
      count: Object.values(cats).reduce((n, posts) => n + posts.length, 0),
      categories: Object.keys(cats).map((c) => ({ id: c, title: c.split('/').map(label).join(' / ') })),
    }))
    .filter((t) => t.count > 0);
}
