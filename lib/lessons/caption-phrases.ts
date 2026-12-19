/** Keep short, qualified English clauses visible as one caption group.
 * This is a bounded grouping rule, not a semantic parser. Longer clauses
 * still need editorial review; never shrink an entire paragraph to a page.
 */
export function joinCaptionClauses<T>(parts: readonly T[], text: (part: T) => string): T[][] {
  const words = parts.flatMap(part => text(part).trim().split(/\s+/).filter(Boolean));
  const protectedBoundaries = new Set<number>();
  for (let start = 0; start < words.length; start++) {
    const word = words[start].toLowerCase().replace(/^[^\p{L}]+|[^\p{L}’']+$/gu, "");
    if (!/^(?:no|not|never|neither|nor|without|cannot|may|might|could|can)$/.test(word) && !/n['’]t$/.test(word)) continue;
    let end = start + 1;
    while (end < words.length && !/[.!?;]["'”’)]*$/.test(words[end - 1])) end++;
    const clause = words.slice(start, end);
    if (clause.length > 12 || clause.join(" ").length > 96) continue;
    for (let boundary = start + 1; boundary < end; boundary++) protectedBoundaries.add(boundary);
  }

  const groups: T[][] = [];
  let cursor = 0;
  let current: T[] = [];
  for (const part of parts) {
    current.push(part);
    cursor += text(part).trim().split(/\s+/).filter(Boolean).length;
    if (!protectedBoundaries.has(cursor)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);
  return groups;
}
