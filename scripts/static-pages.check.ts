// node --no-warnings --experimental-strip-types scripts/static-pages.check.ts
import assert from 'node:assert/strict';
import { MUST_BE_STATIC, headerBlock, isPrivate, missingStatic, orderRedirects, redirectLine } from './static-pages.ts';

// protected and internal routes stay on the Worker; look-alike public pages don't
for (const r of ['/admin', '/admin/users', '/profile', '/api/x', '/_not-found', '/_global-error']) assert.ok(isPrivate(r), r);
for (const r of ['/', '/tools/profile-picture-maker', '/learn/go/http-apis', '/learn/system-design/api-gateway', '/robots.txt']) assert.ok(!isPrivate(r), r);

assert.equal(redirectLine({ source: '/tools', destination: '/', permanent: true }), '/tools / 308');
assert.equal(redirectLine({ source: '/interview/x', destination: '/learn/go', permanent: false }), '/interview/x /learn/go 307');
assert.equal(redirectLine({ source: '/community/:path*', destination: '/learn', permanent: true }), '/community/* /learn 308');
assert.equal(redirectLine({ source: '/a/:path*', destination: '/b/:path*', permanent: true }), '/a/* /b/:splat 308');
assert.equal(redirectLine({ source: '/:path*', has: [{ type: 'host' }], destination: 'https://www.x/:path*', permanent: true }), undefined);

assert.equal(headerBlock([{ source: '/:path*', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] }]), '/*\n  X-Frame-Options: SAMEORIGIN');
// Cloudflare treats every line after a splat as dynamic (max 100), so exact paths go first, order kept within each group
assert.deepEqual(orderRedirects(['/a / 308', '/c/* /x 308', '/b / 308', '/d/* /y 308']), ['/a / 308', '/b / 308', '/c/* /x 308', '/d/* /y 308']);
// pages promised to cost no Worker requests must stay prerendered
assert.deepEqual(missingStatic(['/', '/quiz', '/games', '/games/snake', '/games/glide', '/games/bricks', '/games/mines']), ['/contribute']);
assert.deepEqual(missingStatic(MUST_BE_STATIC), []);
console.log('static-pages checks passed');
