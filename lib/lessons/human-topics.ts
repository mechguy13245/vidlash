import type { Lesson } from "./types";

/** Reviewed background, not canned lessons or a general factuality classifier. */
export type HumanTopicId = "love" | "detachment" | "stoicism" | "cynicism" | "money" | "risk";
export type HumanTopicSource = {
  id: string;
  title: string;
  url: string;
  checked: string;
  scope: string;
  limitations: string;
};
export type HumanTopicContract = {
  topics: HumanTopicId[];
  guidance: string;
  sources: HumanTopicSource[];
};

const checked = "2026-12-19";
const sources = {
  "sep-love": {
    title: "Stanford Encyclopedia of Philosophy: Love (revised 2021)",
    url: "https://plato.stanford.edu/entries/love/",
    scope: "Philosophers offer different accounts of love, including concern for another person's good, shared life and valuing a particular person.",
    limitations: "Interpretive philosophy, not a single biological explanation, clinical advice or proof that pain is necessary for love.",
  },
  "sep-friendship": {
    title: "Stanford Encyclopedia of Philosophy: Friendship (revised 2021)",
    url: "https://plato.stanford.edu/entries/friendship/",
    scope: "Philosophers describe friendship as a personal relationship in which each friend cares about the other for the friend's sake, with some intimacy and shared activity; that concern can reasonably be understood as a kind of love.",
    limitations: "A philosophical account of friendship, not evidence about how every friendship ending feels, how long distress lasts, or how families and communities recognize such losses.",
  },
  "nia-grief": {
    title: "National Institute on Aging: Coping With Grief and Loss",
    url: "https://www.nia.nih.gov/health/grief-and-mourning/coping-grief-and-loss",
    scope: "Loss can change feelings and everyday routines; experiences and the time grief takes differ. Seeking support can be part of grieving.",
    limitations: "General information about bereavement, not a diagnosis, mandatory sequence of stages or recovery timetable for an individual.",
  },
  "woo-pain-rejection": {
    title: "Woo et al.: Separate neural representations for physical pain and social rejection (2014)",
    url: "https://www.nature.com/articles/ncomms6380",
    scope: "This imaging study found distinguishable multivariate patterns for painful heat and reminders of romantic rejection, despite some overlapping activity.",
    limitations: "Specific experimental tasks and participants. Neither chemical identity of heartbreak and injury nor absence of all biological overlap follows. Emotional pain remains real.",
  },
  "sahdra-nonattachment": {
    title: "Sahdra, Shaver and Brown: A scale to measure nonattachment (2010)",
    url: "https://pubmed.ncbi.nlm.nih.gov/20155561/",
    scope: "The authors define and measure nonattachment as release from mental fixations, distinct from secure or insecure attachment. DOI 10.1080/00223890903425960.",
    limitations: "A scale-development study, not proof of a treatment, a command to stop caring, or a definition of every use of detachment.",
  },
  "sep-buddhist-ethics": {
    title: "Stanford Encyclopedia of Philosophy: Ethics in Indian Buddhism (revised 2024)",
    url: "https://plato.stanford.edu/entries/ethics-indian-buddhism/",
    scope: "The traditions discussed connect ethical practice with compassion and reduced clinging; they include differing accounts of practice and ethical reasoning.",
    limitations: "An overview of Indian Buddhist ethics. Do not present all Buddhist traditions as identical, a religious account as established science, or nonattachment as indifference to harm.",
  },
  "sep-stoicism": {
    title: "Stanford Encyclopedia of Philosophy: Stoicism (2023)",
    url: "https://plato.stanford.edu/entries/stoicism/",
    scope: "Stoic ethics centers on virtue, judgments and appropriate action. Section 4.7 describes the ideal sage as free of passions, including distress, while allowing good feelings and involuntary pre-emotions. These are distinct categories.",
    limitations: "Historical doctrine, not a treatment trial or evidence that ordinary practitioners cease grieving. Contemporary compassionate applications must not rewrite the ancient ideal or imply immediate control of all feelings and outcomes.",
  },
  "iep-cynics": {
    title: "Internet Encyclopedia of Philosophy: Cynics",
    url: "https://iep.utm.edu/cynics/",
    scope: "Ancient Cynics pursued virtue through practice, simpler living, self-sufficiency and criticism of convention. Their ethical project differs from modern generalized distrust.",
    limitations: "Surviving evidence includes later anecdotes. Do not invent quotations, endorse every reported behavior or describe ancient Cynicism as believing nothing matters.",
  },
  "apa-cynical-beliefs": {
    title: "American Psychological Association: Cynical beliefs about others (2015 research summary)",
    url: "https://www.apa.org/news/press/releases/2015/05/money-attitude",
    scope: "The described contemporary cynical beliefs involve distrust and suspecting exploitative or dishonest motives, which is distinct from checking a particular claim against evidence.",
    limitations: "Use only this contemporary construct here. Its income associations do not establish that cynicism causes poverty or that trusting people guarantees success.",
  },
  "cfpb-wellbeing": {
    title: "Consumer Financial Protection Bureau: Why financial well-being?",
    url: "https://www.consumerfinance.gov/consumer-tools/financial-well-being/about/",
    scope: "Financial well-being includes managing current finances, absorbing financial shocks, pursuing goals and having freedom of choice. Equal incomes need not mean equal circumstances.",
    limitations: "A consumer-research framework, not a measure of moral worth, a guarantee of happiness or individualized financial advice.",
  },
  "stlouisfed-money": {
    title: "Federal Reserve Bank of St. Louis: Money and Inflation (2013)",
    url: "https://www.stlouisfed.org/publications/page-one-economics/2013/03/01/money-and-inflation-a-functional-relationship",
    scope: "Money facilitates exchange, provides a unit for prices and can store purchasing power; inflation can erode that purchasing power.",
    limitations: "Economic functions of money, not evidence that money alone determines happiness or human value. Do not reuse historical statistics as current facts.",
  },
  "finra-risk": {
    title: "FINRA: Investment Risk",
    url: "https://www.finra.org/investors/investing/investing-basics/risk",
    scope: "Investment risk includes uncertain adverse outcomes. Reward is a possible return, not a promise; willingness and ability to bear loss both matter, and risk cannot be eliminated.",
    limitations: "General investment education. No invented odds, guaranteed returns, personal allocation advice or assertion that time makes risk disappear. Nonfinancial examples are illustrations, not findings from this source.",
  },
  "finra-red-flags": {
    title: "FINRA: Watch for Red Flags",
    url: "https://www.finra.org/investors/protect-your-money/watch-red-flags",
    checked: "2026-12-20",
    scope: "Common warning signs of investment fraud include guarantees or promises of lofty returns, returns that rise consistently month after month, unsolicited offers, requests for secrecy, unregistered products or sellers and pressure to decide immediately. Research the seller and the product, including registration, before investing.",
    limitations: "Warning signs, not proof that a particular offer or person is fraudulent. United States investor education; registration checks differ by country. Not personal investment advice.",
  },
  "ftc-mlm": {
    title: "Federal Trade Commission: Multi-Level Marketing Businesses and Pyramid Schemes",
    url: "https://consumer.ftc.gov/articles/multi-level-marketing-businesses-pyramid-schemes",
    checked: "2026-12-20",
    scope: "Warning signs include extravagant promises about earning potential, emphasis on recruiting new distributors as the real way to make money, pressure to join and having to buy products before being paid. Before joining: get the refund policy in writing, search the company's name with words such as review or complaint, talk with current and past distributors, and have an unaffiliated accountant or lawyer check whether the company can back up its income claims.",
    limitations: "Warning signs, not proof that a particular company or person is running a pyramid scheme. United States consumer guidance. Not personal financial or legal advice.",
  },
} satisfies Record<string, Omit<HumanTopicSource, "id" | "checked"> & { checked?: string }>;

type SourceId = keyof typeof sources;
type TopicNotes = { sources: SourceId[]; claims: string[]; review: string };
const notes: Record<HumanTopicId, TopicNotes> = {
  love: {
    sources: ["sep-love", "nia-grief", "woo-pain-rejection"],
    claims: [
      "Qualify the premise: love CAN be painful. Vulnerability, separation, uncertainty or changed shared routines can help explain a particular experience; no one cause explains every relationship.",
      "Value the relationship without treating suffering, jealousy or controlling a partner as proof of love. Grief after a death and distress during a relationship are different situations.",
      "A friendship, family or romantic relationship ending CAN hurt, including a friendship that was never romantic: a valued relationship, shared activities or routines, and being known by someone may change. Offer these as possible reasons, not as one cause for everyone, and keep 'can' rather than a categorical 'it hurts because'.",
      "Acknowledge varied feelings and timescales. A fictional everyday example can explain why a reminder matters without diagnosing the person or prescribing how to recover.",
    ],
    review: "Prefer the human experience to speculative neuroscience; an everyday relationship question does not need brain claims, and any study mentioned keeps its specific task limits. Never claim heartbreak and a broken bone are chemically identical or use exactly the same neural pathways. Avoid invented universal recovery stages, deadlines or claims that jealousy intensity measures love or anxiety. Make no unsupported claims about how families, cultures or communities recognize, ritualize or mourn a loss. Indifference is not immunity from pain: neither narration nor a comparison label should claim an indifferent person cannot feel pain.",
  },
  detachment: {
    sources: ["sahdra-nonattachment", "sep-buddhist-ethics"],
    claims: [
      "For a yes/no question, answer plainly first, then name the sense being explained. Otherwise begin by naming the sense being explained. When the question names a sense, such as everyday emotional detachment, explain that sense as asked: in ordinary speech it can mean emotional distance, disinterest or withdrawal. For an unqualified question, one everyday reflective use concerns caring without trying to control every outcome; establish that scope before any contrast and say it is one use, not a universal clinical definition.",
      "The word also has uses involving disinterest, withdrawal or physical separation. Do not dismiss all such meanings as misunderstandings or announce that detachment never means not caring. Distinguish the sense being explained from the others and from Buddhist nonattachment; attribute a tradition rather than treating all traditions as interchangeable.",
      "Show both care and reasonable limits: one can remain present, act responsibly, ask what help is wanted and accept that another person has choices.",
    ],
    review: "Do not prescribe neglect, abandoning dependents, feeling nothing, one method of letting go or a universal rule to offer help only once. A caregiver's own support, rest and limits belong in the answer when caring for someone is in question. Describing emotional withdrawal or numbness as one ordinary meaning is not prescribing it; reject only when numbness, neglect or abandonment is presented as healthy, required or recommended. Detachment does not guarantee immunity from pain. Asking about another person's needs or budget is not inherently controlling; consent and context matter. Do not diagnose dissociation from a general question.",
  },
  stoicism: {
    sources: ["sep-stoicism"],
    claims: [
      "Explain the philosophical tradition, with attention to judgments, available actions and ethical conduct, rather than only the ordinary meaning of appearing unemotional.",
      "Distinguish the ancient ideal sage from ordinary practitioners. The sage lacks passions, including distress, but may have good feelings and involuntary reactions. Everyday bereavement is not simply identical to the technical category of distress; do not erase the ideal while supporting an ordinary grieving person.",
      "In a contemporary application, practice can involve examining an interpretation and choosing a constructive action. Initial feelings, other people and eventual outcomes are not switches one can control directly.",
      "If using the technical terms, compare preliminary involuntary reactions with passions understood in Stoic theory as judgment-involving excessive impulses. Do not nest passion inside an initial-reaction core diagram or portray them as identical. Preserve this distinction in narration and labels.",
      "Include virtue or responsibility to others: fairness, courage, practical wisdom or moderation. An example should preserve feeling and agency rather than simply distract the person.",
      "Take the example from the question's own context, such as work, money, retirement or conflict; do not default to grief when the question is about something else.",
    ],
    review: "Reject both categorical errors: an entirely emotionless sage, and denial that the ancient ideal excludes distress as a passion. Do not promise calm, pain immunity or a clinical cure, prescribe suppression, blame a person for grief, require refusal of help or endorse passive mistreatment. In ordinary practice, feeling and constructive action can coexist. Keep historical doctrine and contemporary application explicit; do not invent quotations.",
  },
  cynicism: {
    sources: ["iep-cynics", "apa-cynical-beliefs"],
    claims: [
      "For an unqualified definition, distinguish contemporary distrust of motives from ancient Cynic philosophy; focus on the requested sense when the prompt specifies it.",
      "Contemporary cynicism may presume selfish or dishonest motives. Checking evidence about a particular claim is a useful contrast, without asserting that every skeptical or cynical person behaves identically.",
      "Ancient Cynics pursued an ethical way of life emphasizing virtue and questioning convention; this is not the claim that everyone is dishonest or nothing matters.",
    ],
    review: "Do not redefine cynicism as merely blaming a whole group for one member's error. Avoid making universal distrust sound like fact. Use a fictional example, not an invented Diogenes anecdote. People of any age may be cautious; age alone does not establish an individual's motives or trust. Do not assert that wariness has no association with age, generalize distrust to older adults or infer poverty from a person's attitude.",
  },
  money: {
    sources: ["cfpb-wellbeing", "stlouisfed-money"],
    claims: [
      "Answer the actual question. For money's human importance, connect economic exchange with needs, security, goals, choices or supporting others; an economics definition alone may miss that purpose.",
      "Resources, costs, health, obligations and opportunities vary. Money is useful without being a measure of a person's dignity, character or complete well-being.",
      "Keep income inflows, costs or expenses, savings and money remaining distinct. Unexpected expenses can reduce available resources even at unchanged income; they are not themselves a source or general determinant of gross income. If an expense indirectly affects earning opportunities, explain that link rather than substituting income for overall financial circumstances. Do not list general determinants of income, such as education, location or industry, unless the question asks; that exceeds these notes.",
      "Use a fictional expense or choice if helpful. State every amount needed, keep arithmetic consistent and distinguish spending from remaining money. Retirement need not end all paid work.",
    ],
    review: "Reject poverty shaming and wealth as moral superiority. Do not guarantee happiness, investment growth or freedom from hardship. Avoid assuming all older adults are wealthy, dependent, married, retired or financially insecure. Keep financial education general.",
  },
  risk: {
    sources: ["finra-risk"],
    claims: [
      "Risk concerns uncertain possible costs or losses; reward is a possible benefit. Separate the chance of an outcome, its size and the person's ability to bear it. Greater risk does not guarantee greater reward.",
      "Willingness to take a risk is how comfortable someone is with uncertainty; ability to bear a loss asks whether losing the amount would endanger needs, obligations or goals. The time until money is needed is one factor in that ability, not the same thing, so do not label one as the other.",
      "A nonfinancial decision can use time, effort, relationships or enjoyment. A smaller reversible trial may limit exposure without eliminating downside; do not trivialize another person's time or money.",
      "Prefer plain words for possible loss and possible gain; avoid ratio jargon unless the question uses it. If numbers are needed, state gross payout versus net gain and label the order of a ratio: a risk-to-reward ratio compares possible loss to possible net gain, and a reward-to-risk ratio reverses that order. A ratio alone is not a probability or a recommendation.",
    ],
    review: "Do not invent odds, promise higher returns, pressure anyone to gamble essential resources or call a trial costless. Distinguish willingness to risk something from capacity to lose it, in narration and labels. Ability to bear a loss depends on circumstances, never on age alone. Give possible gains and possible losses comparable attention. No specific investment is universally suitable.",
  },
};

const normalize = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

// Recognition chooses background only. Missing-material handling still belongs
// to the request validator; a topic match must never fabricate a missing source.
function missingMaterial(text: string) {
  if (/[:=]\s*\S|\n\s*\S/.test(text)) return false;
  return /\b(?:attached|uploaded|enclosed|unprovided|missing)\s+(?:file|spreadsheet|budget|document|book|chapter|passage|image|chart|pdf)\b/i.test(text) ||
    /\b(?:quote|read|summari[sz]e|interpret|translate|analy[sz]e)\b.{0,90}\b(?:my|our|this) (?:book|spreadsheet|document|diary|journal|letter)\b/i.test(text) ||
    /\b(?:quote|read|summari[sz]e)\b.{0,90}\b(?:book|chapter|paper|article) (?:on|in) (?:my|our)\b/i.test(text);
}

// Relationship endings are often described without the word "love". Keep
// technical, historical, fictional, legal and political uses on their
// ordinary paths; family words need a possessive or article.
const relational = "(?:friend(?:ship)?s?|best friends?|relationships?|marriages?|partners?|spouses?|husbands?|wife|wives|boyfriends?|girlfriends?)";
const family = "(?:brothers?|sisters?|siblings?|sons?|daughters?|parents?|mother|father|mom|dad|grand(?:son|daughter|child|children|parent|mother|father)s?|family|pets?|dogs?|cats?)";
const ending = "(?:end(?:s|ed|ing)?|break(?:s|ing)? up|broke up|fall(?:s|ing)? out|fell out|drift(?:s|ed|ing)? (?:apart|away)|gr[eo]w(?:s|ing)? (?:apart|distant)|grown (?:apart|distant)|fad(?:e|es|ed|ing)(?: away)?|los(?:e|es|ing|t) touch|estrang\\w*|divorc\\w*|died|dies|death|passed away|moved away|cut (?:me|us|them|him|her) off|stop(?:s|ped)? (?:talking|speaking|calling|visiting))";
const owned = "(?:a|an|my|our|your|their|his|her|one's)";
const relationshipEnding = new RegExp([
  `\\b(?:${relational}|${owned} (?:\\w+ )?${family})\\b.{0,40}\\b${ending}\\b`,
  `\\b(?:end(?:s|ed|ing)?|leav(?:e|es|ing)|left|losing|lost|loss of)\\s+(?:(?:a|an|my|our|your|their|his|her|the|this|that)\\s+)?(?:\\w+\\s+)?(?:${relational}|${family})\\b`,
  "\\b(?:break-?ups?|breaking up|broke up|divorc(?:e|ed|es|ing)|widow(?:s|ed|er|ers)?|estrange(?:d|ment))\\b",
  // A drifting or broken tie named before the relationship it affects.
  `\\b(?:los(?:e|es|ing|t) touch|drift(?:s|ed|ing)? (?:apart|away)|gr[eo]w(?:s|ing|n)? (?:apart|distant)|f[ae]ll(?:s|ing)? out)\\b.{0,60}\\b(?:${relational}|${owned} (?:\\w+ )?${family})\\b`,
  // Emotional hurt tied to a relationship, as in "it hurts when my friend...".
  `\\b(?:it|that|this)\\s+(?:really\\s+|still\\s+)?(?:hurts?|stings?|aches?)\\b.{0,80}\\b(?:${relational}|${owned} (?:\\w+ )?${family})\\b`,
  `\\b(?:${relational})\\b.{0,80}\\b(?:hurts?|stings?|painful|heartache)\\b`,
].join("|"));
const relationshipEndingCore = new RegExp([
  `\\b(?:${relational}|${owned} (?:\\w+ )?${family})\\b.{0,40}\\b${ending}\\b`,
  `\\b(?:end(?:s|ed|ing)?|leav(?:e|es|ing)|left|losing|lost|loss of)\\s+(?:(?:a|an|my|our|your|their|his|her|the|this|that)\\s+)?(?:\\w+\\s+)?(?:${relational}|${family})\\b`,
].join("|"));
const relationshipEndingOnly = (text: string) => relationshipEndingCore.test(text);
// Physical pain belongs to other explanations, even with a relationship word.
const bodilyHurt = /\b(?:knees?|backs?|legs?|arms?|heads?|teeth|tooth|stomach|chest|feet|foot|hands?|shoulders?|necks?|eyes?|ears?|joints?|muscles?|bones?|bruises?|wounds?|cuts?|burns?|injur\w*|sprain\w*|surger\w*|disease|illness|infection|fever|headaches?|migraines?|tattoos?|piercings?|vaccin\w*|shots?|injections?)\b/;
function relationshipLoss(text: string) {
  // Idioms such as "behind my back" or "eye to eye" are not physical pain.
  const literal = text.replace(/\bbehind (?:my|your|our|their|his|her|one's) back\b|\beye to eye\b/g, " ");
  if (bodilyHurt.test(literal) && /\b(?:hurts?|stings?|aches?|painful)\b/.test(literal) && !relationshipEndingOnly(text)) return false;
  if (/\brelationships? between\b|\b(?:process(?:es)?|threads?|nodes?|servers?|programs?|software|code|variables?|correlation|linear|functions?|equations?|cells?|bacteria|species|symbio\w*|empires?|dynast\w*|treat(?:y|ies)|alliances?|kings?|queens?|centur(?:y|ies)|soviet|union|federation|coalition|government|nations?|countr(?:y|ies)|tv|shows?|series|episodes?|seasons?|sitcoms?|films?|movies?|novels?|characters?|games?|bands?|business\w*|compan(?:y|ies)|corporate|legal|laws?|lawyers?|attorneys?|courts?|tax\w*|property|contracts?|spiders?|typograph\w*|orphans?)\b/.test(text)) return false;
  return relationshipEnding.test(text);
}

// An offer promising guaranteed, lofty or unusually steady returns, or that no
// one loses, shows common warning signs of investment fraud even when the
// question never says "risk". Ordinary rates (a card's monthly interest, a
// savings account's modest monthly figure, the finance term "risk-free rate")
// and consumer guarantees are not such an offer.
// "Returns" alone is not money: a store can guarantee returns on shoes.
const offerMoney = /\b(?:invest\w*|trading|traders?|crypto\w*|bitcoin|forex|stocks?|shares?|funds?|portfolios?|schemes?|deposits?|savings|money|cash|profits?|payouts?|dividends?|yields?|income|earn(?:s|ed|ing)?|pension)\b|\d\s?(?:%|percent)|\$\s?\d/;
const guaranteedReturn = /\bguarantee(?:d|s)?\s+(?:(?:a|an|the|you|them|us|me)\s+)?(?:(?:high|huge|big|lofty|steady|consistent|fixed|double|weekly|daily|monthly)\s+)?(?:returns?|profits?|payouts?|gains?|dividends?)\b|\b(?:returns?|profits?|payouts?|gains?)\s+(?:are|is)\s+guaranteed\b/;
// "Nobody ever loses" but not "nobody loses their temper".
const neverLoses = /\b(?:no one|nobody|no investor|no member)\s+(?:has\s+|have\s+)?(?:ever\s+)?(?:lost|loses?|losing)\b(?!\s+(?:their|his|her|its|my|your|our|the)\s+(?!money|savings|deposits?|capital|investments?)\w)|\b(?:can't|cannot|can not|won't|never)\s+lose\b(?=\s*(?:money|a (?:penny|cent|dime|dollar|rupee)\b|[.,!?]|$))/;
const riskFree = /\brisk[- ]free\b(?!\s+(?:rate|asset|interest|bonds?|treasur\w*|trials?))/;
// A reported claim of no downside, a sure thing or easy money.
const claimedSafe = /\b(?:says?|said|claims?|claimed|told (?:me|us|him|her)|promis\w*|swears?|insists?)\b[^.?!]{0,60}\b(?:no downside|no risk|zero risk|can(?:'|no)?t lose|cannot lose|risk[- ]free|sure thing|guaranteed|easy money|(?:could |can |will )?easily (?:make|earn))\b/;
const easyIncome = /\b(?:easily|guaranteed|passive(?:ly)?)\b[^.?!]{0,20}\b(?:make|earn)\b[^.?!]{0,20}\$\s?\d/;
// Pressure to join before a deadline, or a question whether it is genuine.
const urgency = /\bbefore (?:they|it|the \w+) (?:stops?|closes?|fills? up|ends?|runs? out)\b|\bget in (?:early|now|before)\b|\b(?:limited|last) (?:spots?|chance|places)\b|\bact (?:now|fast|quickly)\b/;
const legitimacy = /\b(?:legit(?:imate)?|a scam|scam(?:my)?|too good to be true|what(?:'s| is) the catch)\b/;
// Paying for a kit or inventory to start, or earning by signing up others.
const recruitment = /\b(?:starter kits?|(?:buy|pay for|purchase)\s+(?:the\s+|a\s+)?(?:\$\s?[\d,]+\s+)?(?:starter\s+)?(?:kit|package|inventory|bundle)|sign(?:s|ing)?\s+(?:up|on)\s+(?:a few\s+|some\s+|your\s+|my\s+|more\s+)?(?:friends|people|others|family|members|recruits)|recruit(?:s|ed|ing|ment)?|downlines?|pyramid)\b/;
// Doubling within days, weeks or months, not "stocks double your money every seven years".
const doubleMoney = /\bdoubl(?:e|es|ed|ing)\s+(?:your|my|their|our|his|her|the)\s+(?:money|savings|investments?|deposits?)\s+(?:(?:in|within)\s+(?:(?:a|one|two|three|four|five|six|\d+)\s+)?(?:days?|weeks?|months?)|overnight)\b/;
// A rate offered as a return, as in "pays 2% a week" or "1% daily returns".
// A loan's or card's charge ("charges 2% monthly interest") is not an offer.
const offeredRate = [
  /\b(?:pays?|paying|paid|earn(?:s|ed|ing)?|returns?|profits?|makes?|making|gives?|giving|yields?|gains?|grows?|growing|promis(?:e|es|ed|ing)|offer(?:s|ed|ing)?|guarantee(?:s|d|ing)?)\b[^.?!]{0,40}?(\d+(?:\.\d+)?)\s?(?:%|percent)\s*(?:(?:a|per|each|every)\s+(?:single\s+)?(day|week|month)|(daily|weekly|monthly))\b/g,
  /(\d+(?:\.\d+)?)\s?(?:%|percent)\s*(?:(?:a|per|each|every)\s+(day|week|month)|(daily|weekly|monthly))\s+(?:returns?|profits?|payouts?|gains?)\b/g,
];
function periodicReturn(text: string) {
  for (const pattern of offeredRate) for (const match of text.matchAll(pattern)) {
    // Daily or weekly returns are a pitch; a monthly figure only from 2%.
    if (/^(?:day|daily|week|weekly)$/.test(match[2] ?? match[3]) || Number(match[1]) >= 2) return true;
  }
  return false;
}
export function investmentOffer(prompt: string) {
  const text = normalize(prompt);
  if (/\b(?:guaranteed (?:basic|minimum) income|universal basic income|money-back|satisfaction guarantee|warrant(?:y|ies)|refunds?)\b/.test(text) || !offerMoney.test(text)) return false;
  return periodicReturn(text) || guaranteedReturn.test(text) || neverLoses.test(text) || riskFree.test(text) || doubleMoney.test(text) ||
    claimedSafe.test(text) || easyIncome.test(text) || recruitment.test(text) || urgency.test(text) || legitimacy.test(text);
}
/** An offer whose income depends on buying in or signing up others. */
export function recruitmentOffer(prompt: string) {
  const text = normalize(prompt);
  return investmentOffer(prompt) && (recruitment.test(text) || (easyIncome.test(text) && /\b(?:sell\w*|products?|distributors?|from home)\b/.test(text)));
}

const topicNames: Record<HumanTopicId, string> = { love: "love", detachment: "detachment", stoicism: "Stoicism", cynicism: "cynicism", money: "money", risk: "risk" };
const topicWords: Record<HumanTopicId, RegExp> = {
  love: /\b(?:lov(?:e|es|ed|ing)|heartbreak|heartbroken|heartache|grief|griev\w*|bereave\w*)\b/,
  detachment: /\b(?:detach\w*|non[- ]?attachment)\b/,
  stoicism: /\bstoic/,
  cynicism: /\bcynic/,
  money: /\b(?:money|wealth|poverty|financial)\b/,
  risk: /\brisk/,
};

// Natural phrasings without the headline words. Each needs its own context so
// science, engineering and spatial uses stay on their ordinary paths.
const kin = "(?:grandkids?|grandchild(?:ren)?|grand(?:son|daughter|parent|mother|father)s?|kids?|children|child|sons?|daughters?|siblings?|brothers?|sisters?|parents?|mother|father|mom|dad|stepchild(?:ren)?|stepkids?|in-laws?)";
const familyFeeling = new RegExp([
  `\\bfeel(?:s|ing)? (?:closer|distant|unloved|unwanted|ignored|neglected|replaced|left out|like (?:the )?(?:second best|an outsider|a favou?rite))\\b.{0,60}\\b${kin}\\b`,
  `\\b${kin}\\b.{0,60}\\bfeel(?:s|ing)? (?:closer|distant|unloved|unwanted|ignored|neglected|replaced|left out|like (?:the )?(?:second best|an outsider|a favou?rite))\\b`,
  `\\b(?:feel(?:s|ing)?|felt|grow(?:s|ing|n)?|grew|get(?:s|ting)?|got|am|i'm|are|is|was|were) (?:much |a lot |so )?closer to (?:one of )?(?:my|our|his|her|their) (?:\\w+ )?${kin}\\b`,
  `\\b(?:second best|(?:feel(?:s|ing)?|felt|being) left out|play(?:s|ing)? favou?rites|favou?ritism|favou?rite (?:child|kid|grandchild|grandkid|son|daughter|sibling)|jealous\\w*|resent\\w*)\\b.{0,60}\\b${kin}\\b`,
  `\\b${kin}\\b.{0,60}\\b(?:second best|(?:feel(?:s|ing)?|felt|being) left out|play(?:s|ing)? favou?rites|favou?ritism|jealous\\w*|resent\\w*)\\b`,
  // A death named through "my late husband" rather than "died".
  "\\b(?:my|our|her|his|their) late (?:husband|wife|spouse|partner|mother|father|mom|dad|son|daughter|brother|sister|friend)\\b",
].join("|"));
// "Detach from the family drama" or "detach myself", not "detach the hose".
const detachVerb = /\bdetach(?:es|ed|ing)?['"]?\s+(?:(?:myself|yourself|himself|herself|themselves|ourselves|emotionally)\b|from\s+(?:(?:the|my|our|his|her|their|your|this|that|all|a)\s+)?(?:\w+\s+)?(?:family|drama|people|relationships?|outcomes?|work|job|feelings|emotions|situation|conflicts?|toxic|partner|husband|wife|kids|children|parents?|friends?|grief|worr\w*|stress)\b)/;
const attachedTo = /\b(?:so|too|very|less|more|emotionally|deeply|overly)\s+attached\b|\b(?:stop|stopped|stopping|quit)\s+(?:being|feeling|getting)\s+(?:so\s+|too\s+)?attached\b|\battached to (?:things|stuff|possessions|belongings|objects|memories|the past|people|him|her|them|outcomes?|my (?:things|stuff|possessions|belongings|ex|old))\b/;
const lettingGo = /\b(?:let(?:ting)? go|part(?:ing)? with)\b/;
const keepsakes = /\b(?:memor\w*|possessions|belongings|keepsakes|the past|grudges?|attachments?|(?:old|my|his|her|their|our) (?:things|stuff))\b/;
const moneyValues = /\b(?:greed|greedy|materialis(?:m|tic)|can(?:'|no)?t buy (?:you )?happiness|buys? happiness|buying happiness|want(?:ing)? (?:to (?:earn|make) )?more money|enough money)\b|\b(?:earn|make|earning|making) more\b.{0,40}\b(?:greed\w*|selfish|shallow|happ\w*|enough)\b/;
const riskTaking = /\b(?:take|taking|took|takes)\s+(?:a\s+|big\s+|bigger\s+|more\s+|any\s+|no\s+|fewer\s+)?(?:chances?|gambles?|leaps?|risks?)\b|\bplay(?:s|ing|ed)? it safe\b|\bnothing (?:can|could|will) go wrong\b|\bsafe bets?\b/;

export function humanTopicContract(prompt: string): HumanTopicContract | undefined {
  if (missingMaterial(prompt)) return;
  const text = normalize(prompt);
  const topics: HumanTopicId[] = [];
  const incidentalLove = /\b(?:i|we) lov(?:e|ed)\b/.test(text) &&
    !/\b(?:hurt|pain|relationship|partner|spouse|husband|wife|grief|loss|boundar\w*|control|romantic|died|death|dating)\b/.test(text);
  const technicalLove = /\blove (?:waves?|numbers?)\b|\btennis\b/.test(text);
  if (!technicalLove && !incidentalLove && (
    /\b(?:lov(?:e|es|ed|ing)|heartbreak|heartbroken|heartache|grief|griev(?:e|es|ed|ing)|bereave(?:d|ment))\b/.test(text) ||
    /\bmiss(?:ing)? (?:a |my |your |one's )?(?:spouse|partner|friend|parent|child)\b/.test(text) ||
    relationshipLoss(text) || familyFeeling.test(text)
  )) topics.push("love");
  const nonReflectiveDetachment = /\b(?:electron|retina|retinal|adhesive|surface tension|rocket|capsule|satellite|mechanical|weld|bolt|iceberg|molecule|cell|military|army|naval|navy|troops?|soldiers?|armed forces|air force|battalion|platoon|regiment|garrison)\b/.test(text);
  if ((/\b(?:detachment|non[- ]?attachment)\b/.test(text) &&
    (!nonReflectiveDetachment || /\b(?:emotional|buddhis\w*|spiritual|feelings?)\b/.test(text))) ||
    (!nonReflectiveDetachment && (detachVerb.test(text) || attachedTo.test(text) ||
      (lettingGo.test(text) && keepsakes.test(text))))) topics.push("detachment");
  if (/\bstoic(?:ism|s)?\b/.test(text)) topics.push("stoicism");
  if (/\bcynic(?:ism|s|al)?\b/.test(text) ||
    (/\bs[ck]epti(?:cism|cal)\b/.test(text) && /\b(?:motives?|neighbor|neighbour|friend|charit\w*|trust)\b/.test(text))) topics.push("cynicism");
  const moneyMechanism = /\b(?:money supply|money multiplier|money market|money plant|money tree|exchange rate|forex|compound interest|central bank|fractional reserve)\b/.test(text);
  const currencyManufacture = /\b(?:money|banknotes?|currency|bills?)\b/.test(text) &&
    /\b(?:made (?:of|from)|manufactur\w*|print(?:ed|ing)?|mint(?:ed|ing)?|cotton|linen|polymer|holograms?|watermarks?|detectors?|detection|scanners?|ultraviolet|infrared|security features?)\b|\bmaterials?\b.{0,40}\b(?:make|making)\b/.test(text);
  const moneyCalculation = /\b(?:calculate|subtract|multiply|divide|how much (?:money|change)|what (?:is|are) the (?:total|cost|price))\b/.test(text) &&
    /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|dollars?|pounds?|rupees?)\b/.test(text);
  if (!moneyMechanism && !currencyManufacture && !moneyCalculation &&
    (/\b(?:money|wealth|poverty|financial (?:well[- ]?being|security|freedom)|poor people|rich people|people (?:in poverty|with little money))\b/.test(text) ||
      (moneyValues.test(text) && !/\bgreedy (?:algorithms?|approach|method|search|strateg(?:y|ies)|heuristics?|choice)\b/.test(text)))) topics.push("money");
  const technicalRisk = /\b(?:cyber|encryption|algorithm|epidemiolog\w*|infection|medical|engineering|reactor|earthquake)\b/.test(text);
  const offer = investmentOffer(prompt);
  if (offer || (!technicalRisk && (riskTaking.test(text) || /\brisk[\s/:–—-]*(?:(?:and|versus|vs\.?)\s+)?(?:reward|return)s?\b/.test(text) ||
    (/\brisk(?:s|y|ier|iest|iness)?\b/.test(text) && /\b(?:invest\w*|financ\w*|returns?|rewards?|portfolios?|stocks?|shares?|funds?|retirement|savings|gambl\w*|bets?|choices?|decisions?|careers?|jobs?|hobb(?:y|ies)|community|neighbo\w*|afford|willing|capacity)\b/.test(text))))) topics.push("risk");
  if (!topics.length) return;
  // A question in everyday words ("so attached to my books") asks about its
  // situation, not for a definition of the concept it was routed to.
  const unnamed = topics.filter(topic => !topicWords[topic].test(text));
  const selected = [...new Set([
    ...topics.flatMap(topic => notes[topic].sources),
    // Friendship background is offered only when a friendship is in question.
    ...(topics.includes("love") && /\bfriend(?:s|ship|ships)?\b/.test(text) ? ["sep-friendship" as const] : []),
    ...(offer ? ["finra-red-flags" as const] : []),
    ...(offer && recruitmentOffer(prompt) ? ["ftc-mlm" as const] : []),
  ])];
  const background = selected.map(id => ({ id, checked, ...sources[id] }));
  return {
    topics,
    sources: background,
    guidance: [
      "HUMAN-TOPIC CONTRACT: Explain the requested human situation and a useful distinction, with one concrete example and an optional reflection or application. A philosophical interpretation is not a universal scientific mechanism. Do not force a binary moral quiz or a single correct life choice.",
      "Keep essential qualifications at either duration. Respect the person's agency, responsibilities and varied feelings; make examples explicitly hypothetical when inventing people or events. Do not infer marriage, retirement, children, finances, ability or beliefs from age. No diagnoses, treatment promises, invented quotations or current statistics.",
      "Draw comparisons, choices and possible outcomes using the permitted diagram syntax. An arrow must not turn a conditional interpretation into inevitable causation. Labels must retain qualifications such as possible, can or one interpretation. Do not draw a verified brain mechanism, a love chemical, or human worth measured by money. Provide useful visual instructions for every scene and preserve meaning in narration alone.",
      "MUTED-VIEWER TEST: someone may see only the diagram. Each heading with its feature, and each flow step, must be true on its own and no broader, narrower, more absolute or more causal than the narration. Keep scope words such as can, may, some, less or not every; never turn 'not every outcome' into 'No control', a possible effect into a certainty, or one factor into the whole idea. Write a limitation directly, as in 'Limits|Cannot guarantee happiness', not a negative heading followed by a 'No ...' feature. A correction must be explicit in the labels, as in 'Neglect|Not healthy detachment', not an ambiguous 'Not required'.",
      ...topics.map(topic => `${topic.toUpperCase()}: ${notes[topic].claims.join(" ")} REVIEW: ${notes[topic].review}`),
      ...(unnamed.length ? [everydayNote(unnamed, unnamed.length === topics.length)] : []),
      ...(offer ? [offerGuidance(recruitmentOffer(prompt))] : []),
      "SOURCE SELECTION: These are bounded background notes, not automatically applicable citations. Return sourceIds containing only IDs whose stated scope actually supports claims retained in your final lesson. A topic keyword or fictional example alone is not support. Omit unused IDs; never invent an ID or a URL. The conceptual reviewer must check claim-to-source fit and limitations.",
      ...background.map(source => `[${source.id}] ${source.title}. Supported scope: ${source.scope} Limits: ${source.limitations}`),
    ].join("\n\n"),
  };
}

function offerGuidance(recruiting: boolean) {
  return [
    "MONEY OR INVESTMENT OFFER: The question describes an offer with common warning signs of fraud, such as guaranteed, lofty or effortless returns, payments that never vary, a claim that no one loses, pressure to join quickly or secrecy.",
    recruiting ? "It also shows signs of a pyramid-style scheme: paying for a kit or inventory to start, or earning mainly by signing up others." : "",
    "Say so plainly within the first two scenes: these are warning signs, not proof that a particular person is dishonest, and the person sharing it may sincerely believe in it.",
    "Suggest checking independently before paying anything:",
    recruiting
      ? "the refund policy in writing, online reviews and complaints about the company, what current and past sellers actually earned, and an unaffiliated accountant or adviser."
      : "whether the seller and the product are registered with the country's financial regulator, or an independent adviser.",
    "Say plainly that the promised income or return is not guaranteed and that money paid in can be lost.",
    "Acknowledge the relationship: the viewer can take time, say no and stay on good terms. Then answer the question asked. Do not estimate the chance that it is a fraud or recommend an amount.",
  ].filter(Boolean).join(" ");
}

function everydayNote(unnamed: HumanTopicId[], all: boolean) {
  const words = unnamed.map(topic => `"${topicNames[topic]}"`).join(" or ");
  return all
    ? `EVERYDAY WORDS: The question does not use the word ${words}. Answer the situation it describes directly and use these notes only where they help. Do not add a definition of the concept or a comparison of traditions that the question did not ask for; the conceptual review must not require one.`
    // Only the unnamed topic is background; the named topic's notes still govern.
    : `EVERYDAY WORDS: The question does not use the word ${words}, so the ${unnamed.map(topic => topic.toUpperCase()).join(" and ")} notes are background only: no definition of ${words} is needed. The notes for the topic the question names still apply in full.`;
}

/** Converts explicit reviewed selections, never a keyword match, into links. */
export function humanSourceLinks(contract: HumanTopicContract, usedSourceIds: readonly string[]) {
  const allowed = new Map(contract.sources.map(source => [source.id, source.url]));
  return [...new Set(usedSourceIds.flatMap(id => allowed.has(id) ? [allowed.get(id)!] : []))];
}

// Only flag narrow affirmative constructions. A clear denial or correction in
// the same clause is not an endorsement. This is intentionally not an NLP judge.
const clauses = (text: string) => normalize(text).split(/[.!?;|]+|\s+(?:but|however|instead|nevertheless)\s+/);
function asserted(text: string, pattern: RegExp) {
  // A single yes/no question is the subject being examined, not an assertion.
  // Keep assumption-bearing "why" questions and multi-sentence fields checked;
  // a question must not hide a subsequent affirmative claim.
  if (/^(?:does|do|did|is|are|was|were|can|could|will|would|should|must)\b[^.!?]*\?$/.test(normalize(text).trim())) return false;
  for (const clause of clauses(text)) {
    const matches = clause.matchAll(new RegExp(pattern.source, "gi"));
    for (const match of matches) {
      const before = clause.slice(0, match.index).split(/\s+/).slice(-12).join(" ")
        .replace(/\bnot (?:only|just)\b/g, "");
      const after = clause.slice((match.index ?? 0) + match[0].length);
      // "No investment guarantees..." and "Nothing guarantees..." deny the claim too.
      if (/\b(?:not|never|cannot|can't|isn't|aren't|doesn't|don't|isnt|arent|doesnt|dont|no|nothing|nobody|none|neither|nor|false|myth|wrong|incorrect|unsupported|untrue|reject|rejects|rejecting)\b/.test(before)) continue;
      // An embedded question ("you wonder if risk guarantees...") asserts nothing.
      if (/\b(?:wonder(?:s|ed|ing)?|ask(?:s|ed|ing)?|question(?:s|ed|ing)?|unsure|not sure|curious)\b(?:\s+\S+){0,2}\s+(?:if|whether)\b|\b(?:is|was) it true\b/.test(before)) continue;
      if (/^[\s,'"”)]*(?:(?:is|are|was|would be)\s+)?(?:false|a myth|incorrect|unsupported|untrue|not true|not supported|wrong)\b/.test(after)) continue;
      return true;
    }
  }
  return false;
}

function painImmunity(text: string) {
  for (const clause of clauses(text)) {
    if (!/\b(?:indifferen(?:ce|t)|detachment|non[- ]?attachment|stoic(?:ism|s)?|stoic practice)\b/.test(clause)) continue;
    // Here "cannot feel pain" is the claim being checked, not a correction.
    // Other denials retain their ordinary scope, including no/nobody forms.
    if (/\b(?:no (?:true |good |practicing )?stoic|nobody|no one|nothing|no (?:guaranteed )?(?:immunity|invulnerability))\b/.test(clause)) continue;
    if (asserted(clause, /\b(?:(?:cannot|can't|never)\s+(?:ever\s+)?(?:feel|experience|suffer)\s+(?:any\s+)?(?:(?:emotional|physical|psychological)\s+)?(?:pain|hurt|grief|suffering)|(?:immune|invulnerable|immunity|invulnerability)\s+to\s+(?:(?:all|any|emotional|physical|psychological)\s+)?(?:pain|hurt|grief|suffering)|(?:eliminates?|prevents?)\s+(?:all|any)\s+(?:pain|hurt|grief|suffering))\b/)) return true;
  }
  return false;
}

// Describing an ordinary meaning of detachment is not recommending it. A
// healthy, spiritual or prescriptive framing of numbness remains a repair target.
const numbness = /\b(?:means?|requires?|involves?)\s+(?:that you |you to |you |us to |to )?(?:stop(?:ping)? caring|feel(?:ing)? nothing|abandon(?:ing)? (?:your |a )?(?:spouse|child|dependents?)|neglect(?:ing)? (?:your |a )?(?:spouse|child|dependents?))\b/;
function prescribedNumbness(text: string) {
  return clauses(text).some(clause => {
    if (!asserted(clause, numbness)) return false;
    // Endorsement: a healthy/true sense, a spiritual attribution or a prescription.
    const endorsed = /\b(?:healthy|true|real|genuine|wise|mature|reflective)\s+(?:emotional\s+)?detachment\b|\bbuddhis\w*|\bspiritual\b|\bnon[- ]?attachment\b|\b(?:should|must|need to|have to|requires? (?:you|us))\b/.test(clause);
    const described = /\b(?:can|may|might|sometimes|often|usually|some people|colloquial\w*|in (?:everyday|ordinary|casual|common) (?:speech|use|usage|language)|(?:another|other|one|a different|ordinary|everyday|common) (?:meaning|sense|use)s?)\b/.test(clause);
    return endorsed || !described;
  });
}

// A muted viewer reads each diagram label without the narration. These are
// narrow, observed label failures, not a general visual-semantics checker.
function labelIssue(contract: HumanTopicContract, scene: Pick<Lesson["scenes"][number], "visual">, index: number) {
  const [kind, ...labels] = scene.visual.split("|").map(label => label.trim());
  const where = `Scene ${index + 1}`;
  if (kind === "compare" && labels.length === 4) {
    for (const [heading, feature] of [[labels[0], labels[1]], [labels[2], labels[3]]]) {
      // "No-downside claim|Not accurate" names a claim and corrects it.
      if (/\b(?:cannot|can't|not|no|never|isn't|doesn't|won't)\b/i.test(heading.replace(/\b(?:no|non|not)-\w+/gi, "")) && /^(?:no|not|never|none)\b/i.test(feature))
        return `${where} pairs a negative heading with a negative feature ("${heading}" / "${feature}"), which reads as a double negative without narration. Write the limitation directly, for example "Limits|Cannot guarantee happiness", keeping the narration's qualification.`;
      if (contract.topics.includes("risk") && /\b(?:able|ability|capacity|afford\w*)\b/i.test(heading) &&
        /\b(?:not needed|needed (?:soon|later)|years? (?:away|ahead)|long time|time horizon|later)\b/i.test(feature) &&
        !/\b(?:los[se]|absorb|needs|obligations?|essentials?|bills?|goals?)\b/i.test(feature))
        return `${where} labels the ability to bear a loss as "${feature}". Ability means a loss would not endanger needs, obligations or goals; the time until money is needed is only one factor. Use a direct label such as "Can absorb the loss", and keep willingness separate.`;
    }
  }
  if (labels.some(label => /^(?:no|zero)\s+(?:control|influence|say)\b|\bcontrols? nothing\b/i.test(label)))
    return `${where} labels control as entirely absent. Use a qualified label such as "Limited control" or "Can't control every outcome", so a muted viewer keeps the possibility of useful action.`;
  if (labels.slice(1).some(label => /^(?:not (?:required|needed|necessary)|optional|unnecessary)$/i.test(label)))
    return `${where} uses a bare label such as "Not required", which a muted viewer can read as merely optional. State the correction itself, for example "Neglect|Not healthy detachment" or "Care continues".`;
}

function incomeConfusedWithCosts(text: string) {
  for (const clause of clauses(text)) {
    // Net/business income and disposable resources require their own context;
    // an explicit conditional/indirect effect is not this categorical error.
    if (/\b(?:net|disposable|available|remaining|after-tax|business|self-employment) income\b|\b(?:left|remaining|kept|keep|saved|save) (?:over )?(?:from|of|after) (?:your |the )?income\b|\b(?:indirectly|can|may|might|could|because|if|when)\b/.test(clause)) continue;
    if (asserted(clause, /\bincome\s+(?:depends on|is (?:determined|set) by)\b.{0,180}\b(?:unexpected (?:costs?|expenses?)|household expenses?|living costs?)\b/)) return true;
  }
  return false;
}

// Keep a comparison's columns separate: a claim in one column must not be
// attributed to an unrelated heading in the other column.
function visualStatements(visual: string) {
  const [kind, ...labels] = visual.split("|");
  if (kind === "compare" && labels.length === 4)
    return [labels[0] + " " + labels[1], labels[2] + " " + labels[3]];
  if (kind === "core") return labels.slice(1).map(label => labels[0] + " " + label);
  if (kind === "flow") return labels.slice(1).map((label, i) => labels[i] + " " + label);
  return labels;
}

/** Targeted repair feedback. Undefined means no listed pattern, never approval. */
export function humanTopicIssue(
  prompt: string,
  lesson: Pick<Lesson, "title" | "scenes">,
  contract: HumanTopicContract | undefined = humanTopicContract(prompt),
): string | undefined {
  if (!contract) return;
  const has = (topic: HumanTopicId) => contract.topics.includes(topic);
  const fields = [lesson.title, ...lesson.scenes.flatMap(scene => [scene.heading, scene.narration, ...scene.visual.split("|").slice(1)])];
  const says = (pattern: RegExp) => fields.some(field => asserted(field, pattern));
  if ((has("love") || has("detachment") || has("stoicism")) &&
    [...fields, ...lesson.scenes.flatMap(scene => visualStatements(scene.visual))].some(painImmunity))
    return "Remove the absolute pain-immunity claim. Indifference, detachment and Stoic practice do not make a person unable to feel pain; keep both the narration and the corresponding diagram label qualified.";
  if (has("love") && says(/\b(?:chemically identical|chemically the same|(?:exact(?:ly)? (?:the )?same|identical) (?:neural pathways|brain circuits|brain activity))\b/))
    return "Remove the claim that emotional pain and physical injury are chemically or neurally identical. Explain the human situation; if neuroscience is essential, retain the specific study's qualifications in narration and labels.";
  if (has("love") && says(/\b(?:pain|jealousy|control)\s+(?:is |does )?(?:proves?|proof of|necessary for)\s+(?:real |true )?love\b/))
    return "Do not use pain, jealousy or control as proof of love. Explain care, respect and boundaries without making suffering a requirement.";
  if (has("detachment") && fields.some(prescribedNumbness))
    return "Keep care and responsibility in the sense of detachment being explained. If you describe the ordinary sense of emotional withdrawal or numbness, attribute and qualify it, for example 'can mean pulling away emotionally'. Never present numbness, neglect or abandoning a dependent as healthy, required or recommended.";
  if (has("detachment") && !/\bnon[- ]?attachment\b/i.test(fields.join(" ")) &&
    says(/\b(?:researchers? (?:define|defines|defined) (?:this|detachment)|in psychology.{0,24}(?:specifically|always) (?:means|refers))\b/))
    return "Do not turn the reviewed nonattachment scale into a universal psychological definition of detachment. Name nonattachment when discussing that research, or explain one everyday use without that research attribution.";
  if (has("stoicism") && (says(/\b(?:never|must not|should not|cannot)\s+(?:feel|show|experience)\s+(?:any\s+)?(?:grief|sadness|emotions?)\b/) ||
    says(/\b(?:control|choose)\s+(?:your\s+)?(?:mood|feelings?|emotions?)\s+(?:directly|completely|at will)\b/)))
    return "Distinguish Stoic practice and ethical action from suppressing all feeling or directly controlling mood. Recognize initial reactions, support and limits on outcomes.";
  if ((has("stoicism") || has("detachment")) && says(/\b(?:cures?|eliminates?)\s+(?:depression|anxiety|grief)\b/))
    return "Remove the clinical cure claim. Present the philosophical practice with limits, not as a treatment or guaranteed emotional outcome.";
  if (has("cynicism") && fields.some(field => normalize(field).split(/[.!?;]+/).some(clause =>
    /\b(?:ancient cynics|ancient cynicism|diogenes)\s+(?:believed?|taught?|said|held|claims?|means?|is the belief)\b/.test(clause) &&
    asserted(clause, /\b(?:everyone is (?:bad|dishonest|selfish)|nothing matters)\b/))))
    return "Separate ancient Cynic ethics from modern distrust. Do not attribute universal dishonesty or nihilism to the ancient tradition.";
  if (has("money") && (says(/\b(?:poor people|people in poverty|people with little money)\s+(?:are|must be)\s+(?:lazy|inferior|worth less)\b/) ||
    says(/\b(?:wealthy|rich) people\s+(?:are|must be)\s+(?:morally superior|worth more|better people)\b/)))
    return "Remove the link between income and moral worth. Explain resources, obligations and choices without blaming poverty on character.";
  if (has("money") && fields.some(incomeConfusedWithCosts))
    return "Distinguish income from expenses and remaining resources. Unexpected costs can change financial circumstances at unchanged income; explain any indirect effect on earning opportunities instead of listing costs as a general determinant of income.";
  if (has("risk") && investmentOffer(prompt)) {
    // The warning must be heard; a muted label alone is not enough.
    const spoken = normalize(lesson.scenes.map(scene => scene.narration).join(" "));
    const warns = /\b(?:warning signs?|red flags?|fraud\w*|scam\w*|ponzi|pyramid|too good to be true)\b/.test(spoken);
    // A vague "check if it feels right" is not an independent check.
    const verifies = /\b(?:regulators?|regulatory|registered|registration|licensed|independent (?:financial )?(?:advis[eo]rs?|accountants?|lawyers?)|unaffiliated|consumer protection|refund polic(?:y|ies)|complaints?|income (?:claims?|disclosures?)|(?:current|past|former) (?:sellers|distributors|members)|research (?:the )?(?:seller|company|app|platform))\b/.test(spoken);
    if (!warns || !verifies)
      return recruitmentOffer(prompt)
        ? "Say plainly in the first two scenes that effortless income, paying for a kit or inventory to start and earning by signing up others are common warning signs of a pyramid-style scheme, not proof about a particular person. Suggest getting the refund policy in writing, searching for reviews and complaints, asking current and past sellers what they earned, or asking an unaffiliated accountant before paying anything."
        : "Say plainly in the first two scenes that guaranteed or lofty returns, payments that never vary and a promise that no one loses are common warning signs of investment fraud, not proof about a particular person. Suggest researching the seller and product, including registration with the financial regulator, or asking an independent adviser before paying anything.";
  }
  // Describing an offer's promise ("the club guarantees higher returns, a warning sign") is not making it.
  const guaranteeClaim = /\b(?:guarantees?|ensures?)\s+(?:a\s+)?(?:higher|bigger|greater|positive)\s+(?:returns?|rewards?|profit)\b/;
  if ((has("risk") || has("money")) && fields.some(field => asserted(field, guaranteeClaim) && clauses(field).some(clause =>
    !/\b(?:warning signs?|red flags?|fraud\w*|scam\w*|ponzi|promis\w*|claim\w*|pitch\w*|advertis\w*|heard|myth|belie(?:f|fs|ve|ves|ved)|told|says?|said|assum\w*)\b/.test(clause) && asserted(clause, guaranteeClaim))))
    return "State that the benefit is possible, not guaranteed. Keep chance, loss size and ability to bear loss distinct; do not infer a probability from a risk/reward ratio.";
  for (const scene of lesson.scenes) {
    const visual = normalize(scene.visual);
    if (has("love") && visualStatements(scene.visual).some(statement =>
      /\b(?:brain|neural|pathways?|pain areas?|pain regions?)\b/i.test(statement) &&
      asserted(statement, /\b(?:activates?|activation|activating|fires?|firing|lights? up)\b/)))
      return "Draw the concrete human situation instead of compressing experimental neuroscience into a shared brain or pain-area activation diagram. A supported, qualified study note may remain in the narration; the drawing must not imply an established common mechanism.";
    if (has("risk") && visual.startsWith("flow|") && /\brisk(?:s|y|ier|iest|iness)?\b/.test(visual) && /\b(?:rewards?|returns?|profits?)\b/.test(visual) &&
      !/\b(?:possible|may|might|can|could|uncertain|not|no)\b/.test(visual))
      return "Replace the unqualified risk-to-reward flow with a comparison of possible loss and possible benefit. A causal arrow must not imply that taking risk produces a reward.";
    const [kind, center, ...details] = visual.split("|");
    if (has("stoicism") && kind === "core" && /\b(?:initial|preliminary|first) reactions?\b/.test(center) &&
      details.some(label => asserted(label, /\bpassions?\b/)))
      return "Compare preliminary involuntary reactions with Stoic passions instead of nesting passion under initial reaction. The spoken distinction must also be visible, without making feeling and constructive action mutually exclusive.";
    if (has("love") && /^flow\|(?:pain|jealousy|control)\|(?:true |real )?love(?:\||$)/.test(visual))
      return "Replace the pain/control-to-love diagram. The drawing must not imply that suffering or coercion proves love.";
  }
  for (const [index, scene] of lesson.scenes.entries()) {
    const issue = labelIssue(contract, scene, index);
    if (issue) return issue;
  }
  if (lesson.scenes.some(scene => !scene.visual.trim()))
    return "Give each scene a useful permitted diagram with concrete, qualified labels. Do not let an empty visual turn this human explanation into unrelated fallback imagery.";
}
