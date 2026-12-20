/** Keep negations and qualifications with the words they govern, and find
 * the few places a long qualified clause can still continue on a new page.
 * This is a bounded grouping rule, not a semantic parser: it knows a handful
 * of closed word classes and never guesses which words are verbs.
 */
const negation = /^(?:no|not|never|neither|nor|without|cannot)$/;
const hedge = /^(?:may|might|could|can)$/;
const auxiliary = /^(?:do|does|did|is|are|was|were|am|be|been|being|has|have|had|will|would|shall|should|must)$/;
// A page may start with an adjunct preposition, a subordinate clause or a
// contrast. Each begins a phrase that cannot carry the clause's predicate.
// "To" can begin an instruction ("to fix them"), "like" a quoted thought,
// "as" and "than" a comparison, and "except" and "unless" reverse the
// claim, so those boundaries stay closed. So do bare commas, which can
// introduce a quoted thought ("the thought, | I always fail").
const opener = /^(?:about|across|after|against|along|among|around|at|before|behind|beyond|between|by|despite|during|for|from|in|inside|into|near|of|on|onto|over|since|through|throughout|toward|towards|under|until|upon|with|within|because|although|though|while|whereas|when|whenever|if|but|yet)$/;
// Under a hedge, ", and" or ", or" continues a list of possibilities. Under a
// negation only ", and" with a new subject starts an independent clause: a
// bare verb ("explain, | or apologize") or ", or" ("you failed, | or the pain
// is permanent") stays in scope, and so does "that" ("and that nothing matters").
const subject = /^(?:i|you|he|she|it|we|they|there|this|these|those|someone|people|the|a|an|my|your|his|her|its|our|their)$/;
// A subordinate clause or contrast between a hedge and a later negation
// gives that negation its own clause: "may worry, because it | does not".
const clauseStart = /^(?:because|although|though|while|whereas|when|whenever|if|but|yet|since|until|after|before)$/;
const binding = /^(?:to|as|like|than)$/;

const bare = (word: string) => word.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}’']+$/gu, "");
const isTrigger = (word: string) => negation.test(word) || hedge.test(word) || /n['’]t$/.test(word);
const closes = (word: string) => /[.!?;]["'”’)]*$/.test(word);

/** Word boundaries (index of the word after the break) that a caption page
 * must not fall on. A negation or hedge and the next two words of its clause
 * always share a page. In a short clause the later boundaries stay closed
 * too, except before a phrase that cannot carry the governed predicate. */
export function protectedBoundaries(words: readonly string[]) {
  const plain = words.map(bare);
  const comma = (i: number) => /,["'”’)]*$/.test(words[i] ?? "");
  const opens = (boundary: number, start: number, end: number) => {
    const [previous, word, next = ""] = plain.slice(boundary - 1, boundary + 2);
    if (opener.test(word)) return true;
    // ", and it does not prove love" or ", and control doesn't make it real"
    // starts a clause with its own subject or its own negation.
    if (comma(boundary - 1) && /^(?:and|or)$/.test(word)) {
      if (hedge.test(plain[start]) || (word === "and" && subject.test(next))) return true;
      for (let i = boundary + 1; i < Math.min(end, boundary + 4); i++) {
        if (isTrigger(plain[i])) return true;
        if (comma(i) || closes(words[i])) break;
      }
      return false;
    }
    // Inside a hedge, a negation in its own clause may lead the next page.
    // Inside a negation it cannot: "does not mean you | cannot heal" reverses
    // the claim, and "You may find you | cannot sleep" drops the hedge.
    if (hedge.test(plain[start]) && plain.slice(start + 1, boundary).some(w => clauseStart.test(w)) &&
      ((isTrigger(word) && !auxiliary.test(previous)) || (auxiliary.test(word) && /^(?:not|never)$/.test(next)))) return true;
    // A final "every outcome." is an object. "A failure." could be a label
    // ("does not make you | a failure"), so other articles stay closed.
    return word === "every" && end - boundary <= 2 && !binding.test(previous) && !opener.test(previous);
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
      // A hedge's first word may end its core at a comma: "can hurt, | since ...".
      const core = boundary < start + 3 && !(boundary === start + 2 && hedge.test(plain[start]) &&
        comma(start + 1) && opener.test(plain[boundary]));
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
