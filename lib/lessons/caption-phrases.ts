/** Keep negations and qualifications with the words they govern, and find
 * the few places a long qualified clause can still continue on a new page.
 * This is a bounded grouping rule, not a semantic parser: it knows a handful
 * of closed word classes and never guesses which words are verbs.
 */
const negation = /^(?:no|not|never|neither|nor|without|cannot)$/;
const hedge = /^(?:may|might|could|can)$/;
const auxiliary = /^(?:do|does|did|is|are|was|were|am|be|been|being|has|have|had|will|would|shall|should|must)$/;
// Under a hedge, ", and" or ", or" continues a list of possibilities. Under a
// negation only ", and" with a new subject starts an independent clause: a
// bare verb ("explain, | or apologize") or ", or" ("you failed, | or the pain
// is permanent") stays in scope, and so does "that" ("and that nothing matters").
const subject = /^(?:i|you|he|she|it|we|they|there|this|these|those|someone|people|the|a|an|my|your|his|her|its|our|their)$/;

const bare = (word: string) => word.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}’']+$/gu, "");
const isTrigger = (word: string) => negation.test(word) || hedge.test(word) || /n['’]t$/.test(word);
const closes = (word: string) => /[.!?;]["'”’)]*$/.test(word);

// After a comma, these start a new clause that gives a reason or a contrast.
// They are clause-level breaks only when a real clause follows: "but only
// after two weeks" or "because not ..." still restrict the words before them.
const clauseBreak = /^(?:but|yet|although|though|whereas|because|since)$/;
const restriction = /^(?:only|not|never|if|unless|when|whenever|after|before|until|once|while|during)$/;

/** Word boundaries (index of the word after the break) that a caption page
 * must not fall on. A negation or hedge and the next two words of its clause
 * always share a page, and "does | not" never ends a page. A short clause
 * stays whole for phrase grouping, the WebVTT file and Classic captions. With
 * `split`, Pop and Marker may continue it on a new page only at a comma that
 * starts an independent clause; never before a condition, time or place. */
export function protectedBoundaries(words: readonly string[], { split = false }: { split?: boolean } = {}) {
  const plain = words.map(bare);
  const comma = (i: number) => /,["'”’)]*$/.test(words[i] ?? "");
  const opens = (boundary: number, start: number, end: number) => {
    if (!split || !comma(boundary - 1)) return false;
    const [word, next = ""] = plain.slice(boundary, boundary + 2);
    // ", but she can still act" or ", because the routine changed".
    if (clauseBreak.test(word)) return !restriction.test(next);
    // ", and it does not prove love" or ", and control doesn't make it real"
    // starts a clause with its own subject or its own negation. Under a hedge,
    // ", or" continues a list of possibilities: "give some, lend it, | or decline".
    if (/^(?:and|or)$/.test(word)) {
      if (restriction.test(next)) return false;
      if ((word === "or" && hedge.test(plain[start])) || (word === "and" && subject.test(next))) return true;
      for (let i = boundary + 1; i < Math.min(end, boundary + 4); i++) {
        if (isTrigger(plain[i])) return true;
        if (comma(i) || closes(words[i])) break;
      }
    }
    return false;
  };

  const blocked = new Set<number>();
  for (let start = 0; start < words.length; start++) {
    // "It does | not prevent pain" would leave an affirmative "It does".
    if (start > 0 && /^(?:not|never)$/.test(plain[start]) && auxiliary.test(plain[start - 1]) && !closes(words[start - 1])) {
      blocked.add(start);
    }
    // "No," answering a question does not negate the words after it.
    if (!isTrigger(plain[start]) || (plain[start] === "no" && comma(start))) continue;
    let end = start + 1;
    while (end < words.length && !closes(words[end - 1])) end++;
    const clause = words.slice(start, end);
    // Longer clauses still need editorial review; never shrink an entire paragraph to a page.
    const short = clause.length <= 12 && clause.join(" ").length <= 96;
    for (let boundary = start + 1; boundary < end; boundary++) {
      // In Pop and Marker, a hedge's first word may end its core at a comma
      // before a new clause: "A café can hurt, | since a routine changed."
      const core = boundary < start + 3 && !(split && boundary === start + 2 && hedge.test(plain[start]) &&
        comma(start + 1) && clauseBreak.test(plain[boundary]) && !restriction.test(plain[boundary + 1] ?? ""));
      if (core || (short && !opens(boundary, start, end))) blocked.add(boundary);
    }
  }
  return blocked;
}

/** Group consecutive parts so no group boundary falls on a protected word boundary. */
export function joinCaptionClauses<T>(parts: readonly T[], text: (part: T) => string): T[][] {
  const words = (part: T) => text(part).trim().split(/\s+/).filter(Boolean);
  const blocked = protectedBoundaries(parts.flatMap(words));
  const groups: T[][] = [];
  let cursor = 0;
  let current: T[] = [];
  for (const part of parts) {
    current.push(part);
    cursor += words(part).length;
    if (!blocked.has(cursor)) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);
  return groups;
}
