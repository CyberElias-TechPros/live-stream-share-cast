import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const route = (path) => readFile(new URL(`../pages/${path}.tsx`, import.meta.url), 'utf8');
const profile = await route('profile/[username]');
assert.match(profile, /@\/pages\/Profile/);
assert.doesNotMatch(profile, /ProtectedRoute/, 'public creator profiles must be guest-accessible');
assert.match(await route('stream/create'), /<ProtectedRoute\s+requireStreamer/, 'stream creation requires streamer status');
for (const path of ['dashboard', 'admin', 'settings', 'notifications', 'moderation']) {
  assert.match(await route(path), /<ProtectedRoute/, `${path} must require authentication`);
}
console.log('route visibility contract: passed');
