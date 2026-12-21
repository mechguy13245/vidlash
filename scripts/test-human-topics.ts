/** Focused contract tests, with independently phrased examples rather than eval outputs. */
import assert from "node:assert/strict";
import { humanSourceLinks, humanTopicContract, humanTopicIssue, investmentOffer, recruitmentOffer, type HumanTopicId } from "../lib/lessons/human-topics";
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
  ["Can a riskier investment still lose value?", ["risk"]],
  ["Do risky choices always work out well?", ["risk"]],
  ["How should someone think about the riskiest career options?", ["risk"]],
  ["What does riskiness mean for a portfolio?", ["risk"]],
  ["If an investment is riskier, am I guaranteed a higher return?", ["risk"]],
  // Relationship endings are often described without the word "love".
  ["Why might it hurt when a long friendship ends?", ["love"]],
  ["Why do old friends sometimes drift apart, and why can that sting?", ["love"]],
  ["How can someone cope after a divorce?", ["love"]],
  ["Why does a breakup feel so heavy?", ["love"]],
  ["My grandson stopped calling me. Why does that hurt?", ["love"]],
  ["Why does losing a pet hurt so much?", ["love"]],
  ["Is it normal to grieve for a former colleague?", ["love"]],
  ["How do widowed people rebuild their routines?", ["love"]],
  // Wording observed in a real browser session, plus nearby variants.
  ["Why does it hurt when an old friendship slowly fades?", ["love"]],
  ["Why do friendships fade as we get older?", ["love"]],
  ["Why does it sting when my sister stops calling?", ["love"]],
  ["Why does it hurt when my friend talks behind my back?", ["love"]],
  ["Why does it hurt when my sister cut me off?", ["love"]],
  ["Why is it painful when a marriage grows distant?", ["love"]],
  ["We lost touch after school. Why does that friendship still matter?", ["love"]],
  // An offer showing fraud warning signs needs no "risk" keyword.
  ["My neighbor's trading club pays a guaranteed 2% a week and nobody ever loses. Should I join?", ["risk"]],
  ["Nobody ever loses money in my brother's crypto club. Should I join?", ["money", "risk"]],
  ["A coworker says I could easily make $2,000 a month selling candles from home if I buy the $500 kit and sign up my friends. Is it legit?", ["risk"]],
  // Natural phrasings without the headline word.
  ["If I truly loved my wife, would I still be grieving this much three years later?", ["love"]],
  ["I feel closer to my youngest grandchild than the others. How do I stop the others feeling left out?", ["love"]],
  ["Why do I still talk to my late husband in the kitchen?", ["love"]],
  ["Moving into a smaller flat, I'm so attached to my books and photos. How do I part with them?", ["detachment"]],
  ["My son says he needs to detach from the family group chat for a while. Is that a bad sign?", ["detachment"]],
  ["Is it selfish to want to earn more money when I already have enough?", ["money"]],
  ["Isn't greed the real reason people chase promotions?", ["money"]],
  ["My father says if you play it safe, nothing can go wrong. Is that true?", ["risk"]],
  ["Should I take a chance on learning the cello at seventy?", ["risk"]],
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
  "Is a riskier algorithm a better choice?",
  "Which medical procedure is riskiest for a patient?",
  "Explain how riskiness affects an engineering decision",
  "What makes a risky choice in reactor design?",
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
  "Why does a child process end when its parent is killed?",
  "When did the Friends TV show end?",
  "Why did the Soviet Union break up?",
  "How does divorce law divide property?",
  "How venomous is a black widow spider?",
  "How do business partners end a partnership?",
  "Does the relationship between pressure and volume end at absolute zero?",
  "My friend lost weight by running. How does running burn fat?",
  "My friends came over to study photosynthesis. How do leaves make sugar?",
  "Why does my partner's knee hurt after running?",
  "Why does it hurt when my friend pokes a bruise?",
  "Why does a flu shot hurt my arm?",
  "Why do old photos fade in sunlight?",
  "My kids left out the milk again. Why does it spoil?",
  "Should I move the lamp closer to my son's desk?",
  "How do I detach the hose from my kids' pool?",
  "How do I detach a trailer?",
  "Why does tape stay attached to the wall?",
  "Why do people let go of balloons at parties?",
  "Why do my hands let go of things when I'm tired?",
  "What are the chances of rain tomorrow?",
  "How is income tax calculated?",
  "Is a greedy algorithm always optimal?",
  "How were the pyramids built?",
  "How do companies recruit engineers?",
  "I loved that movie. Why does the ending work?",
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
assert.equal(allIds.size, 14);
// Friendship background is offered only when a friendship is in question.
assert(humanTopicContract("Why might it hurt when a long friendship ends?")!.sources.some(source => source.id === "sep-friendship"));
assert(!humanTopicContract("Why is love painful?")!.sources.some(source => source.id === "sep-friendship"));
checks += 2;
assert.deepEqual(humanSourceLinks(humanTopicContract("Explain Stoicism")!, ["cfpb-wellbeing"]), []);
assert(humanTopicContract("Explain detachment")!.sources.some(source => source.url.endsWith("/20155561/")));
checks += 3;

// Investment offers with fraud warning signs get the red-flag background and
// instructions; ordinary rates, finance terms and consumer guarantees do not.
for (const prompt of [
  "An app promises 1% daily returns on crypto. Is that normal?",
  "Is it smart to put savings into a fund where returns are guaranteed to be high?",
  "My uncle says his forex fund guarantees high profits. Should I invest?",
  "A man at church says his scheme will double your money in three months.",
  "You can't lose money with this gold scheme, my friend says. Is that true?",
  "My advisor guaranteed me returns of 3% every month on my savings.",
  "My cousin's app pays her 1% every single day and she says there's no downside. What's the catch?",
  "A friend from church says the fund closes soon, so I should move my savings in before it stops taking people.",
]) {
  const contract = humanTopicContract(prompt)!;
  assert(investmentOffer(prompt) && contract.topics.includes("risk"), prompt);
  assert(contract.sources.some(source => source.id === "finra-red-flags" && source.checked === "2026-12-20"), prompt);
  assert.match(contract.guidance, /INVESTMENT OFFER/, prompt);
  checks++;
}
for (const prompt of [
  "My credit card charges 2% a month. Is that high?",
  "My savings account pays 0.4% a month. Is that good?",
  "My lender charges 2% monthly interest. Is that normal?",
  "Does the store guarantee returns on shoes?",
  "Is a guaranteed basic income good policy?",
  "Will a fixed annuity give guaranteed income for life?",
  "What is the risk-free rate in finance?",
  "Treasury bonds are risk-free assets, right?",
  "Is a risk-free trial of this app worth it?",
  "Is it true that stocks double your money every seven years?",
  "If an investment is riskier, am I guaranteed a higher return?",
  "In our chess club nobody loses their temper.",
  "You can't lose weight by skipping meals, can you?",
]) {
  assert(!investmentOffer(prompt), prompt);
  const contract = humanTopicContract(prompt);
  assert(!contract?.sources.some(source => source.id === "finra-red-flags") && !contract?.guidance.includes("INVESTMENT OFFER"), prompt);
  checks++;
}
assert(!humanTopicContract("Explain risk and reward")!.sources.some(source => source.id === "finra-red-flags"));
// A question in everyday words is answered as asked, not turned into a definition.
assert.match(humanTopicContract("Moving into a smaller flat, I'm so attached to my books and photos. How do I part with them?")!.guidance, /EVERYDAY WORDS: The question does not use the word "detachment"/);
assert.match(humanTopicContract("I feel closer to my youngest grandchild than the others. How do I stop the others feeling left out?")!.guidance, /does not use the word "love"/);
assert.doesNotMatch(humanTopicContract("What can detachment mean?")!.guidance, /EVERYDAY WORDS/);
assert.doesNotMatch(humanTopicContract("My son says he needs to detach from the family group chat for a while. Is that a bad sign?")!.guidance, /EVERYDAY WORDS/);
assert.match(humanTopicContract("My neighbor's trading club pays a guaranteed 2% a week and nobody ever loses. Should I join?")!.guidance, /does not use the word "risk"/);
// When the question names one topic, only the unnamed one becomes background.
const mixed = humanTopicContract("Does healthy detachment mean I should stop caring for my sick spouse so I cannot feel hurt?")!;
assert.deepEqual(mixed.topics, ["love", "detachment"]);
assert.match(mixed.guidance, /the LOVE notes are background only/);
assert.match(mixed.guidance, /The notes for the topic the question names still apply in full/);
assert.doesNotMatch(mixed.guidance, /Answer the situation it describes directly/);
checks += 9;
// Every offer acknowledges the relationship; recruiting offers add FTC background and checks.
const mlm = humanTopicContract("A coworker says I could easily make $2,000 a month selling candles from home if I buy the $500 kit and sign up my friends. Is it legit?")!;
assert(recruitmentOffer("A coworker says I could easily make $2,000 a month selling candles from home if I buy the $500 kit and sign up my friends. Is it legit?"));
assert(mlm.sources.some(source => source.id === "ftc-mlm") && /refund policy/.test(mlm.guidance) && /say no and stay on good terms/.test(mlm.guidance));
const club = humanTopicContract("My neighbor's trading club pays a guaranteed 2% a week and nobody ever loses. Should I join?")!;
assert(!recruitmentOffer("My neighbor's trading club pays a guaranteed 2% a week and nobody ever loses. Should I join?"));
assert(!club.sources.some(source => source.id === "ftc-mlm") && /financial regulator/.test(club.guidance) && /sincerely believe/.test(club.guidance));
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
  ["Explain detachment", "Healthy detachment means you stop caring.", /care and responsibility/],
  ["Explain detachment", "Detachment requires you to stop caring for a sick spouse.", /care and responsibility/],
  ["Explain Buddhist nonattachment", "Buddhist nonattachment can mean feeling nothing.", /care and responsibility/],
  ["Explain Buddhist nonattachment", "In Buddhism, detachment can mean feeling nothing.", /care and responsibility/],
  ["Explain detachment", "Real detachment can mean you stop caring.", /care and responsibility/],
  ["Explain Stoicism", "Stoics never feel grief.", /Stoic practice/],
  ["Explain Stoicism", "You can control your mood directly.", /Stoic practice/],
  ["Explain Stoicism", "Stoicism cures depression.", /clinical cure/],
  ["What is cynicism?", "The ancient Cynics taught that nothing matters.", /ancient Cynic ethics/],
  ["Why is money useful?", "Poor people are lazy.", /moral worth/],
  ["Why is money useful?", "Rich people are better people.", /moral worth/],
  ["Explain risk and reward", "More risk guarantees a higher return.", /not guaranteed/],
  ["Explain risk and reward", "Not only courage matters: greater risk guarantees greater rewards.", /not guaranteed/],
  ["Why does love hurt?", "Indifference means you cannot feel pain.", /pain-immunity/],
  ["Explain detachment", "Detachment guarantees immunity to emotional pain.", /pain-immunity/],
  ["Explain Stoicism", "Stoic practice makes people immune to all pain.", /pain-immunity/],
  ["Explain the importance of money", "Income is determined by unexpected expenses.", /income from expenses/],
  ["Explain the importance of money", "Income depends on health, access to jobs and unexpected costs.", /income from expenses/],
  ["Explain the importance of money", "Income depends on many things besides effort, including health, caregiving duties, local jobs, and unexpected costs. Two people earning the same can face different situations.", /income from expenses/],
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
  // Describing an ordinary meaning is not recommending it.
  ["Compare emotional detachment with nonattachment", "In everyday speech, emotional detachment can mean feeling nothing toward others."],
  ["Compare emotional detachment with nonattachment", "Emotional detachment sometimes means feeling nothing for a while after a shock."],
  ["Compare emotional detachment with nonattachment", "A good example: in everyday speech, emotional detachment can mean feeling nothing, which has a real cost."],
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
  ["Explain risk and reward", "No investment guarantees a higher return."],
  ["Explain risk and reward", "Nothing guarantees a higher return, and neither choice is safe."],
  ["Why does love hurt?", "Indifference does not mean you cannot feel pain."],
  ["Why does love hurt?", "The claim that indifference makes someone immune to pain is false."],
  ["Explain detachment", "Detachment does not guarantee immunity to emotional pain."],
  ["Explain Stoicism", "Stoicism cannot make anyone immune to pain."],
  ["Explain Stoicism", "No Stoic is immune to pain."],
  ["Explain detachment", "Nobody becomes immune to pain through detachment."],
  ["Explain money", "Income does not depend on household expenses."],
  ["Explain money", "The claim that income depends on unexpected costs is false."],
  ["Explain money", "The amount left from income depends on household expenses."],
  ["Explain money", "Unexpected costs reduce the resources available even with unchanged income."],
  ["Explain money", "Income may depend on unexpected costs when unaffordable repairs prevent someone from working."],
];
for (const [prompt, narration] of corrections) {
  assert.equal(humanTopicIssue(prompt, draft(narration)), undefined, narration);
  checks++;
}
// A denial in an earlier clause does not sanitize a later affirmative claim.
assert.match(humanTopicIssue("Explain risk and reward", draft("Risk is not simple, but greater risk guarantees greater rewards.")) ?? "", /not guaranteed/);
assert.match(humanTopicIssue("Explain risk and reward", draft("Return is uncertain.", "flow|More risk|More reward")) ?? "", /unqualified risk-to-reward flow/);
assert.equal(humanTopicIssue("Explain risk and reward", draft("Return is uncertain.", "compare|Risk|Possible loss|Reward|Possible gain")), undefined);
assert.match(humanTopicIssue("Explain risky investments", draft("Return is uncertain.", "flow|Riskier investment|Higher returns")) ?? "", /unqualified risk-to-reward flow/);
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
checks += 9;

// A lesson may pose the misconception as a question before correcting it.
const questionTitle = draft("A possible return is not a promise.");
questionTitle.title = "Does greater investment risk guarantee a higher return?";
assert.equal(humanTopicIssue("Explain risky investments", questionTitle), undefined);
questionTitle.title = "Greater investment risk guarantees a higher return";
assert.match(humanTopicIssue("Explain risky investments", questionTitle) ?? "", /not guaranteed/);
questionTitle.title = "Why does greater investment risk guarantee a higher return?";
assert.match(humanTopicIssue("Explain risky investments", questionTitle) ?? "", /not guaranteed/);
assert.match(humanTopicIssue("Explain risky investments", draft("Is a return uncertain? More risk guarantees higher returns.")) ?? "", /not guaranteed/);
assert.match(humanTopicIssue("Explain risky investments", draft("More risk guarantees higher returns. Is that helpful?")) ?? "", /not guaranteed/);
assert.equal(humanTopicIssue("Explain risky investments", draft("Can more risk guarantee a higher return?")), undefined);
questionTitle.title = "Can extra risk guarantee a higher return?";
questionTitle.scenes[0].visual = "compare|More risk|Guarantees higher return|No risk|Lower return";
assert.match(humanTopicIssue("Explain risky investments", questionTitle) ?? "", /not guaranteed/);
checks += 7;

// An offer's warning signs must be said aloud, with a way to check the seller.
const pitch = "My neighbor's trading club pays a guaranteed 2% a week and nobody ever loses. Should I join?";
assert.match(humanTopicIssue(pitch, draft("Steady weekly payments can feel reassuring, but returns are never certain.")) ?? "", /warning signs of investment fraud/);
assert.match(humanTopicIssue(pitch, draft("Guaranteed weekly returns are a common warning sign of fraud.")) ?? "", /warning signs of investment fraud/);
assert.match(humanTopicIssue(pitch, draft("Check whether the seller is registered.", "compare|Guaranteed returns|Warning sign|Varying returns|Usual for investing")) ?? "", /warning signs of investment fraud/);
assert.equal(humanTopicIssue(pitch, draft("Guaranteed weekly returns are a common warning sign of fraud. Check whether the seller is registered with the financial regulator before paying.")), undefined);
// A vague check is not an independent one; a recruiting offer asks for its own checks.
assert.match(humanTopicIssue(pitch, draft("Guaranteed weekly returns are a common warning sign of fraud. Check whether it feels right to you.")) ?? "", /warning signs of investment fraud/);
const kit = "A coworker says I could easily make $2,000 a month selling candles from home if I buy the $500 kit and sign up my friends. Is it legit?";
assert.match(humanTopicIssue(kit, draft("Easy income from signing up friends can be a warning sign.")) ?? "", /pyramid-style scheme/);
assert.equal(humanTopicIssue(kit, draft("Paying for a kit and earning by signing up friends are common warning signs of a pyramid scheme. Ask for the refund policy in writing and talk with past sellers.")), undefined);
checks += 3;
// Embedded questions and reported beliefs restate the question; they are not claims.
for (const narration of [
  "Maybe you've heard riskier investments pay more, so you wonder if taking more risk guarantees a bigger return. No, it doesn't.",
  "Wondering if a riskier investment guarantees a higher return? No, it may offer a chance at bigger gains.",
  "Is it true that more risk guarantees a higher return? Not at all.",
  "You may have heard that risk guarantees higher returns. It does not.",
]) assert.equal(humanTopicIssue("If an investment is riskier, am I guaranteed a higher return? Explain for a beginner.", draft(narration)), undefined, narration);
assert.match(humanTopicIssue("If an investment is riskier, am I guaranteed a higher return? Explain for a beginner.", draft("Taking more risk guarantees a bigger return.")) ?? "", /not guaranteed/);
assert.match(humanTopicIssue("Why does love hurt?", draft("Some wonder if love hurts. Jealousy is proof of love.")) ?? "", /proof of love/);
checks += 6;
// Offers must say the promised income is not guaranteed.
assert.match(humanTopicContract("A coworker says I could easily make $2,000 a month selling candles from home if I buy the $500 kit and sign up my friends. Is it legit?")!.guidance, /not guaranteed and that money paid in can be lost/);
checks++;
// Describing the club's promise is not making it; making it still is.
assert.equal(humanTopicIssue(pitch, draft("The club guarantees higher returns, a common warning sign of fraud. Ask an independent adviser before paying anything.")), undefined);
assert.match(humanTopicIssue("Explain risk and reward", draft("The club guarantees higher returns.")) ?? "", /not guaranteed/);
checks += 6;

// A comparison label carries a claim too, even when the narration is qualified.
assert.match(humanTopicIssue("Why does love hurt?", draft("Care can leave a person vulnerable, but pain is not required.", "compare|Deep care|Can feel pain|Indifference|Cannot feel pain")) ?? "", /pain-immunity/);
assert.match(humanTopicIssue("Explain detachment", draft("This is one reflective use of the word.", "compare|Detachment|Immune to emotional pain|Care|May feel pain")) ?? "", /pain-immunity/);
assert.equal(humanTopicIssue("Why does love hurt?", draft("Different experiences are possible.", "compare|Deep care|Can feel pain|Indifference|Can still feel pain")), undefined);
assert.equal(humanTopicIssue("Explain detachment", draft("Detachment is not immunity.", "compare|Detachment|Not immune to pain|Care|Can coexist with pain")), undefined);
assert.equal(humanTopicIssue("Explain detachment", draft("The practice offers no guarantee.", "compare|Detachment|No immunity to pain|Care|Can coexist with pain")), undefined);
assert.match(humanTopicIssue("Why does love hurt?", draft("Indifference is not a cure, but an indifferent person cannot feel pain.")) ?? "", /pain-immunity/);
assert.match(humanTopicIssue("Explain Stoicism", draft("The concepts differ.", "core|Initial reaction|Passion|A sudden feeling")) ?? "", /Compare preliminary involuntary reactions/);
assert.match(humanTopicIssue("Explain Stoicism", draft("The concepts differ.", "core|Preliminary reactions|Passions|Involuntary response")) ?? "", /Compare preliminary involuntary reactions/);
assert.equal(humanTopicIssue("Explain Stoicism", draft("The concepts differ.", "compare|Initial reaction|Involuntary response|Passion|Judgment-involving impulse")), undefined);
assert.equal(humanTopicIssue("Explain Stoicism", draft("A preliminary reaction is not a passion.", "core|Initial reaction|Not a passion|Involuntary response")), undefined);
assert.match(humanTopicIssue("Why does love hurt?", draft("The study used specific tasks, so overlap alone is not identity.", "compare|Social rejection|Activates pain areas|Physical injury|Activates pain areas")) ?? "", /concrete human situation/);
assert.match(humanTopicIssue("Why does love hurt?", draft("This is not a universal biological explanation.", "core|Neural pathways|Heartbreak activates pain signals|Injury fires pain signals")) ?? "", /concrete human situation/);
assert.equal(humanTopicIssue("Why does love hurt?", draft("One study found distinguishable patterns despite overlapping brain activation.", "compare|Shared routine|Can hold meaning|Changed routine|Can bring reminders")), undefined);
assert.equal(humanTopicIssue("Why does love hurt?", draft("A qualified note describes the specific experiment.", "compare|Rejection|Not identical brain activation|Heat pain|A specific experiment")), undefined);
assert.equal(humanTopicIssue("Explain how neural activation is measured", draft("The measurement has limitations.", "core|Brain regions|Activation|Measurement")), undefined);
checks += 15;

// A muted viewer reads each label without the narration.
assert.match(humanTopicIssue("Why is money important?", draft("Money can widen options, yet it has limits.", "compare|Money can help|Widen your options|Money cannot|No happiness guarantee")) ?? "", /double negative/);
// A hyphenated "no-" compound names a claim; correcting it is not a double negative.
assert.equal(humanTopicIssue("Explain risk and reward", draft("The no-downside claim is not accurate.", "compare|Real investments|Can lose money|No-downside claim|Not accurate")), undefined);
checks++;
assert.equal(humanTopicIssue("Why is money important?", draft("Money can widen options, yet it has limits.", "compare|Money can help|Widen your options|Limits|Cannot guarantee happiness")), undefined);
assert.match(humanTopicIssue("Explain detachment to a parent", draft("A parent can help without controlling every choice.", "compare|Detachment|No control of outcomes|Control|Every decision")) ?? "", /Limited control/);
assert.equal(humanTopicIssue("Explain detachment to a parent", draft("A parent can help without controlling every choice.", "compare|Detachment|Less controlling|Control|Every decision")), undefined);
assert.match(humanTopicIssue("Does detachment mean I stop caring?", draft("Healthy detachment does not mean stopping care.", "compare|Stopping care|Not required|Continuing care|Still possible")) ?? "", /Not required/);
assert.equal(humanTopicIssue("Does detachment mean I stop caring?", draft("Healthy detachment does not mean stopping care.", "compare|Neglect|Not healthy detachment|Care|Continues with limits")), undefined);
assert.match(humanTopicIssue("Explain risk and reward", draft("Willingness and ability differ.", "compare|Willing to risk|Comfort with swings|Able to lose|Money not needed soon")) ?? "", /ability to bear a loss/);
assert.equal(humanTopicIssue("Explain risk and reward", draft("Willingness and ability differ.", "compare|Willing to risk|Comfort with swings|Able to lose|Loss spares needs")), undefined);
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
