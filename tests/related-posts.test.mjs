import test from 'node:test';
import assert from 'node:assert/strict';
import { selectRelatedPosts } from '../lib/relatedPosts.ts';

test('Older guides receive relevant links instead of repeating the newest three', () => {
  const posts = Array.from({length: 9}, (_, i) => ({slug: `guide-${i}`, category: 'Discipline'}));
  const incoming = new Set();
  for (const current of posts) {
    const selected = selectRelatedPosts(posts, current, p => p.category);
    assert.equal(selected.length, 3);
    assert.equal(new Set(selected.map(p => p.slug)).size, 3);
    assert(!selected.some(p => p.slug === current.slug));
    selected.forEach(p => incoming.add(p.slug));
  }
  assert.equal(incoming.size, posts.length);
});
test('Small topics do not acquire irrelevant links to fill three slots', () => {
  const posts = [{slug:'a',category:'Discipline'},{slug:'b',category:'Discipline'},{slug:'c',category:'Finance'}];
  assert.deepEqual(selectRelatedPosts(posts, posts[0], p => p.category), [posts[1]]);
  assert.deepEqual(selectRelatedPosts(posts, posts[2], p => p.category), []);
});
