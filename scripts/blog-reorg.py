#!/usr/bin/env python3
"""One-off Knowledge Hub reorganisation (2026-12-06): moves data/blogs posts into the new
topic/category folders, writes data/blog-redirects.json (old URL -> new URL), rewrites
internal /blogs/ links, and strips "Part N:" style prefixes from titles.
Run from the repo root: python3 scripts/blog-reorg.py [--dry]"""
import json, os, re, subprocess, sys

ROOT = 'data/blogs'
DS = 'infrastructure_&_distributed_systems/Distributed_systems'
DS_GROUPS = {
    'foundations': ['00', '01', '02', '03', '04', 'distributed-systems-deep-dive'],
    'data': ['05', '06', '07', '08', '09', '10', '12', '33', '34', '35', '36', '37'],
    'messaging': ['11', '18', '19', '20', '21', '31'],
    'resilience': ['22', '23', '24', '25', '26', '32'],
    'scaling': ['13', '14', '15', '16', '17', '27', '40'],
    'operations': ['28', '29', '30', '38', '39', '41', '44', '45', '46', '47'],
}
# Whole folders: old "topic/category" -> new "topic/category".
FOLDERS = {
    'Programming/Go': 'programming-languages/go',
    'Programming/JavaScript': 'programming-languages/javascript',
    'Programming/NodeJS': 'programming-languages/nodejs',
    'dSA/cheat_sheet': 'data-structures-and-algorithms/patterns',
    'networking/network_fundamentals': 'networking/internet-basics',
    'networking/application_transport_protocols': 'networking/web-protocols',
    'networking/authentication_authorization_layer': 'networking/secure-transport',
    'database/sQL': 'databases/sql',
    'database/modeling': 'databases/data-modeling',
    'database/performance': 'databases/performance',
    'database/cache': 'databases/in-memory-stores',
    'aPI_design_&_application_protocols/protocols': 'apis/api-styles',
    'lLD/design_principal': 'software-design/principles',
    'lLD/concurreny_patterns': 'software-design/concurrency-patterns',
    'domain/security': 'security/essentials',
    'domain/banking': 'banking-and-payments/payments',
    'infrastructure_&_distributed_systems/containers_&_orchestration': 'containers-and-cloud/docker',
    'cloud_system/networking': 'containers-and-cloud/cloud-networking',
    'HLD/scenario_based': 'system-design/scenarios',
}
# Single files that belong somewhere other than their folder's new home.
FILES = {
    'networking/network_fundamentals/understanding-rpc.md': 'networking/web-protocols',
    'networking/network_fundamentals/websocket-real-time-bidirectional-communication.md': 'networking/web-protocols',
    'Programming/Go/07-production-rest-api-complete-guide.md': 'apis/building-apis',
    'lLD/design_principal/06-go-interfaces-deep-dive.md': 'programming-languages/go',
    'database/performance/banking-database-design-scale.md': 'banking-and-payments/banking-systems',
    'database/performance/banking-system-design-complete-guide.md': 'banking-and-payments/banking-systems',
    'database/performance/database-design-interview-guide.md': 'system-design/interview-guides',
    f'{DS}/42-system-design-case-studies.md': 'system-design/case-studies',
    f'{DS}/43-interview-preparation.md': 'system-design/interview-guides',
}
PREFIX = re.compile(r'^(?:System Design Part \d+|SQL Mastery Guide Part \d+|Chapter \d+|Part \d+|Domain)\s*:\s*')

def target(rel):
    if rel in FILES:
        return FILES[rel]
    folder, name = rel.rsplit('/', 1)
    if folder == DS:
        for cat, keys in DS_GROUPS.items():
            if any(name.startswith(k) for k in keys):
                return f'distributed-systems/{cat}'
        raise SystemExit(f'unmapped distributed systems post: {name}')
    if folder in FOLDERS:
        return FOLDERS[folder]
    raise SystemExit(f'unmapped post: {rel}')

def url(rel):
    return '/blogs/' + rel[:-3]

def main(dry):
    # Old paths come from git's committed tree (macOS disks ignore case; git's spelling is what deploys).
    tracked = subprocess.run(['git', 'ls-tree', '-r', '--name-only', 'HEAD', ROOT], capture_output=True, text=True, check=True).stdout.split()
    posts = sorted(os.path.relpath(p, ROOT) for p in tracked if p.endswith('.md'))
    fold = {k.lower(): v for k, v in list(FOLDERS.items()) + list(FILES.items())}
    def target_ci(rel):  # mapping keys were written from the disk spelling; match case-insensitively
        if rel.lower() in fold:
            return fold[rel.lower()]
        folder = rel.rsplit('/', 1)[0]
        return fold[folder.lower()] if folder.lower() in fold else target(rel)
    moves = {p: f'{target_ci(p)}/{p.rsplit("/", 1)[1]}' for p in posts}
    assert len(set(moves.values())) == len(moves), 'two posts would land on the same path'
    # Disk spelling differs from git's for some folders (dSA vs DSA): redirect both.
    disk = {'DSA/': 'dSA/'}
    redirects = [{'source': url(src), 'destination': url(n), 'permanent': True}
                 for o, n in moves.items() if o != n
                 for src in {o, *(o.replace(a, b, 1) for a, b in disk.items() if o.startswith(a))}]
    print(f'{len(moves)} posts, {len(redirects)} redirects')
    if dry:
        for o, n in list(moves.items())[:5]: print(' ', o, '->', n)
        return
    for o, n in moves.items():
        os.makedirs(os.path.join(ROOT, os.path.dirname(n)), exist_ok=True)
        if o != n and not os.path.exists(os.path.join(ROOT, n)):
            subprocess.run(['git', 'mv', os.path.join(ROOT, o), os.path.join(ROOT, n)], check=True)
    # Rewrite internal links and strip title prefixes in every post.
    link_map = {url(o): url(n) for o, n in moves.items()}
    pattern = re.compile('|'.join(re.escape(k) for k in sorted(link_map, key=len, reverse=True)) + r'(?=[)#"\s]|$)')
    for n in moves.values():
        path = os.path.join(ROOT, n)
        s = open(path).read()
        s2 = pattern.sub(lambda m: link_map[m.group(0)], s)
        s2 = re.sub(r'^(title:\s*"?)(.*?)("?\s*)$', lambda m: m.group(1) + PREFIX.sub('', m.group(2)) + m.group(3), s2, count=1, flags=re.M)
        if s2 != s:
            open(path, 'w').write(s2)
    # Remove now-empty old folders.
    for d, _, _ in sorted(os.walk(ROOT), key=lambda x: -len(x[0])):
        if d != ROOT and not os.listdir(d):
            os.rmdir(d)
    json.dump(redirects, open('data/blog-redirects.json', 'w'), indent=1)

if __name__ == '__main__':
    main('--dry' in sys.argv)
