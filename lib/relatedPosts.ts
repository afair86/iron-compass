/** Keep recommendations within the topic, while giving older guides a route in. */
export function selectRelatedPosts<T extends { slug: string; category?: string }>(
  posts: T[],
  current: T,
  context: (post: T) => string,
): T[] {
  const siblings = posts.filter((post) => context(post) === context(current));
  const position = siblings.findIndex((post) => post.slug === current.slug);
  const ordered = position < 0 ? siblings : [
    ...siblings.slice(position + 1),
    ...siblings.slice(0, position),
  ];
  const candidates = ordered.filter((post) => post.slug !== current.slug);
  const sameCategory = candidates.filter((post) => current.category && post.category === current.category);
  const selected = [...sameCategory, ...candidates];
  return selected.filter((post, index) => selected.findIndex((other) => other.slug === post.slug) === index).slice(0, 3);
}
