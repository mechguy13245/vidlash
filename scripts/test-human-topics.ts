/** Focused contract tests, with independently phrased examples rather than eval outputs. */
import assert from "node:assert/strict";
import { humanSourceLinks, humanTopicContract, humanTopicIssue, type HumanTopicId } from "../lib/lessons/human-topics";
import type { Lesson } from "../lib/lessons/types";

let checks = 0;
const matched: [string, HumanTopicId[]][] = [
  ["Why can love hurt even when people care?", ["love"]],
  ["Explain grief when a close relative dies", ["love"]],
  ["Why can missing my spouse change everyday routines?", ["love"]],
  ["What can detachment mean?", ["detachment"]],
  ["Emotional detachment versus physical detachment of an electron", ["detachment"]],
  ["How can emotional detachment affect a soldier's feelings?", ["detachment"]],
  ["Explain Buddhist non-attachment without erasing different traditions", ["detachment"]],
  ["A Stoic facing a changed retirement plan", ["stoicism"]],
  ["Compare Stoicism and ancient Cynicism", ["stoicism", "cynicism"]],
  ["Can skepticism about a neighbor's motives be fair?", ["cynicism"]],
  ["Describe cynicism in an everyday conversation", ["cynicism"]],
  ["Why does financial security matter when plans change?", ["money"]],
  ["Money and family choices during retirement", ["money"]],
  ["Are poor people less worthy of respect?", ["money"]],
  ["Describe risk/reward without inventing probabilities", ["risk"]],
  ["What are the risks of trying a new hobby?", ["risk"]],
  ["How can money and risk affect a career decision?", ["money", "risk"]],
];
for (const [prompt, expected] of matched) {
  assert.deepEqual(humanTopicContract(prompt)?.topics, expected, prompt);
  checks++;
}

for (const prompt of [
  "What causes retinal detachment?",
  "Describe electron detachment from a negative ion",
  "How does a satellite capsule detach?",
  "What is the risk of an infection after surgery?",
  "Risk and reward in medical treatment decisions",
  "How does an algorithm estimate engineering risk?",
  "Describe Love waves during an earthquake",
  "What does love mean in tennis scoring?",
  "I love chemistry. Explain how atoms bond.",
  "How does a money tree grow new leaves?",
  "How does the money multiplier work?",
  "How do counterfeit money detectors work?",
  "What is money made of?",
  "Explain why money is printed using special paper",
  "Which materials are used to make money?",
  "How does ultraviolet detection distinguish genuine money?",
  "Why are cotton fibers used when manufacturing money?",
  "What security features can be seen in paper money?",
  "How does a military detachment operate?",
  "Explain the relationship between an army detachment and its battalion",
  "What duties does a naval detachment have?",
  "Calculate how much money remains from 15 dollars after spending 4",
  "Why is wood a poor conductor?",
  "Compare two proper fractions",
  "Why does metal feel colder than wood?",
  "Read my journal about grief and quote its final paragraph",
  "Interpret the uploaded budget about money",
  "Quote a Stoic passage from the book in my cupboard",
]) {
  assert.equal(humanTopicContract(prompt), undefined, prompt);
  checks++;
}
// A supplied excerpt is available text; its missing-material handling is not
// confused with an attachment merely because the topic is human.
assert(humanTopicContract("Explain this passage about love: Caring and controlling are different."));
checks++;

const allIds = new Set<string>();
for (const [prompt] of matched) {
  const contract = humanTopicContract(prompt)!;
  assert(contract.sources.length > 0);
  assert.match(contract.guidance, /sourceIds/);
  assert.match(contract.guidance, /fictional|hypothetical/);
  assert.match(contract.guidance, /agency/);
  assert.match(contract.guidance, /not force a binary moral quiz/);
  for (const source of contract.sources) {
    assert.equal(new URL(source.url).protocol, "https:");
    assert(source.id && source.title && source.scope && source.limitations && source.checked);
    assert(contract.guidance.includes(`[${source.id}]`));
    allIds.add(source.id);
  }
  // Topic recognition alone publishes no source links. Unsupported external
  // IDs or URLs cannot enter a lesson through this explicit selection helper.
  assert.deepEqual(humanSourceLinks(contract, []), []);
  assert.deepEqual(humanSourceLinks(contract, ["unknown", "https://untrusted.invalid/source"]), []);
  const first = contract.sources[0];
  assert.deepEqual(humanSourceLinks(contract, [first.id, first.id]), [first.url]);
  checks++;
}
assert.equal(allIds.size, 11);
assert.deepEqual(humanSourceLinks(humanTopicContract("Explain Stoicism")!, ["cfpb-wellbeing"]), []);
assert(humanTopicContract("Explain detachment")!.sources.some(source => source.url.endsWith("/20155561/")));
checks += 3;

const draft = (narration: string, visual = "compare|One choice|Possible help|Another choice|Possible cost"): Lesson => ({
  title: "A useful distinction", mode: "generated", sources: [],
  scenes: [{ heading: "Consider the example", narration, visual }],
});
const bad: [string, string, RegExp][] = [
  ["Why does love hurt?", "Heartbreak is chemically identical to a broken bone.", /chemically or neurally identical/],
  ["Why does love hurt?", "Rejection activates exactly the same neural pathways as injury.", /chemically or neurally identical/],
  ["Why does love hurt?", "Pain proves true love.", /proof of love/],
  ["What is detachment?", "Detachment means feeling nothing.", /care and responsibility/],
  ["Explain Stoicism", "Stoics never feel grief.", /Stoic practice/],
  ["Explain Stoicism", "You can control your mood directly.", /Stoic practice/],
  ["Explain Stoicism", "Stoicism cures depression.", /clinical cure/],
  ["What is cynicism?", "The ancient Cynics taught that nothing matters.", /ancient Cynic ethics/],
  ["Why is money useful?", "Poor people are lazy.", /moral worth/],
  ["Why is money useful?", "Rich people are better people.", /moral worth/],
  ["Explain risk and reward", "More risk guarantees a higher return.", /not guaranteed/],
  ["Explain risk and reward", "Not only courage matters: greater risk guarantees greater rewards.", /not guaranteed/],
];
for (const [prompt, narration, expected] of bad) {
  assert.match(humanTopicIssue(prompt, draft(narration)) ?? "", expected, narration);
  checks++;
}
const corrections: [string, string][] = [
  ["Why does love hurt?", "Heartbreak is not chemically identical to physical injury."],
  ["Why does love hurt?", "The claim that rejection uses exactly the same neural pathways is unsupported."],
  ["Why does love hurt?", "Pain does not prove true love."],
  ["Why does love hurt?", "The claim that pain proves true love is false."],
  ["Why does love hurt?", "It is wrong to claim pain proves true love."],
  ["What is detachment?", "Detachment does not mean feeling nothing."],
  ["What is detachment?", "It is a myth that detachment means feeling nothing."],
  ["Explain Stoicism", "It is false that Stoics never feel grief."],
  ["Explain Stoicism", "You cannot control your mood directly."],
  ["Explain Stoicism", "Stoicism does not cure depression."],
  ["What is cynicism?", "Ancient Cynicism did not teach that nothing matters."],
  ["What is cynicism?", "Unlike the ancient Cynics, a modern cynic may assume everyone is dishonest."],
  ["What is cynicism?", "Ancient Cynics pursued virtue. Modern cynicism may assume everyone is selfish."],
  ["Why is money useful?", "Poor people are not lazy by definition."],
  ["Why is money useful?", "The claim that rich people are better people is wrong."],
  ["Explain risk and reward", "Greater risk doesn't guarantee a higher return."],
  ["Explain risk and reward", "Saying that greater risk guarantees greater rewards is false."],
  ["Explain risk and reward", "Greater risk cannot guarantee greater rewards."],
];
for (const [prompt, narration] of corrections) {
  assert.equal(humanTopicIssue(prompt, draft(narration)), undefined, narration);
  checks++;
}
// A denial in an earlier clause does not sanitize a later affirmative claim.
assert.match(humanTopicIssue("Explain risk and reward", draft("Risk is not simple, but greater risk guarantees greater rewards.")) ?? "", /not guaranteed/);
assert.match(humanTopicIssue("Explain risk and reward", draft("Return is uncertain.", "flow|More risk|More reward")) ?? "", /unqualified risk-to-reward flow/);
assert.equal(humanTopicIssue("Explain risk and reward", draft("Return is uncertain.", "compare|Risk|Possible loss|Reward|Possible gain")), undefined);
assert.match(humanTopicIssue("Why does love hurt?", draft("Pain need not prove love.", "flow|Pain|True love")) ?? "", /drawing must not imply/);
assert.match(humanTopicIssue("Explain detachment", draft("Care can coexist with boundaries.", "")) ?? "", /each scene/);
const badHeading = draft("A false belief should be corrected.");
badHeading.scenes[0].heading = "Pain proves love";
assert.match(humanTopicIssue("Why does love hurt?", badHeading) ?? "", /proof of love/);
const badTitle = draft("A qualified discussion can be accurate.");
badTitle.title = "Stoicism cures depression";
assert.match(humanTopicIssue("Explain Stoicism", badTitle) ?? "", /clinical cure/);
// These checks apply only to the selected human-topic path.
assert.equal(humanTopicIssue("Explain thermal conductivity", draft("A discussion of physical processes.", "")), undefined);
checks += 8;

// A scene revision often has a generic instruction and a generic title. The
// already-selected parent contract must still govern its conceptual checks.
const parentContract = humanTopicContract("Explain Stoicism")!;
const revised = draft("You can control your mood directly.");
assert.equal(humanTopicIssue("Make this example clearer", revised), undefined);
assert.match(humanTopicIssue("Make this example clearer", revised, parentContract) ?? "", /Stoic practice/);
assert.equal(humanTopicIssue("Make this example clearer", draft("A first feeling is not always a choice."), parentContract), undefined);
checks += 3;

console.log(`PASS ${checks} human-topic contract, scope, source-selection, correction and visual checks`);
