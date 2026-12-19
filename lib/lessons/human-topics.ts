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
  "nia-grief": {
    title: "National Institute on Aging: Coping With Grief and Loss",
    url: "https://www.nia.nih.gov/health/grief-and-mourning/coping-grief-and-loss",
    scope: "Loss can change feelings and everyday routines; experiences and the time grief takes differ. Seeking support is compatible with grieving.",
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
    scope: "Stoic ethics centers on virtue, judgments and appropriate action. It distinguishes passions from preliminary involuntary reactions and recognizes good feelings and social duties.",
    limitations: "Historical philosophy, not a treatment trial. Ordinary stoic appearance is not the whole tradition; practice does not give immediate control of all feelings or outcomes.",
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
} satisfies Record<string, Omit<HumanTopicSource, "id" | "checked">>;

type SourceId = keyof typeof sources;
type TopicNotes = { sources: SourceId[]; claims: string[]; review: string };
const notes: Record<HumanTopicId, TopicNotes> = {
  love: {
    sources: ["sep-love", "nia-grief", "woo-pain-rejection"],
    claims: [
      "Qualify the premise: love CAN be painful. Vulnerability, separation, uncertainty or changed shared routines can help explain a particular experience; no one cause explains every relationship.",
      "Value the relationship without treating suffering, jealousy or controlling a partner as proof of love. Grief after a death and distress during a relationship are different situations.",
      "Acknowledge varied feelings and timescales. A fictional everyday example can explain why a reminder matters without diagnosing the person or prescribing how to recover.",
    ],
    review: "Prefer the human experience to speculative neuroscience. Never claim heartbreak and a broken bone are chemically identical or use exactly the same neural pathways. Avoid invented universal recovery stages, deadlines or claims that jealousy intensity measures love or anxiety.",
  },
  detachment: {
    sources: ["sahdra-nonattachment", "sep-buddhist-ethics"],
    claims: [
      "Name the meaning being explained. In everyday reflective use, detachment can mean caring without trying to control every outcome; that is one defined use, not a universal clinical definition.",
      "Separate that use from emotional numbness, physical separation and Buddhist nonattachment. If discussing a tradition, attribute it rather than treating all traditions as interchangeable.",
      "Show both care and reasonable limits: one can remain present, act responsibly, ask what help is wanted and accept that another person has choices.",
    ],
    review: "Do not prescribe neglect, abandoning dependents, feeling nothing or a universal rule to offer help only once. Asking about another person's needs or budget is not inherently controlling; consent and context matter. Do not diagnose dissociation from a general question.",
  },
  stoicism: {
    sources: ["sep-stoicism"],
    claims: [
      "Explain the philosophical tradition, with attention to judgments, available actions and ethical conduct, rather than only the ordinary meaning of appearing unemotional.",
      "Practice can involve examining an interpretation and choosing a constructive action. Initial feelings, other people and eventual outcomes are not switches one can control directly.",
      "Include virtue or responsibility to others: fairness, courage, practical wisdom or moderation. An example should preserve feeling and agency rather than simply distract the person.",
    ],
    review: "Do not promise calm or a clinical cure, blame a person for grief, require refusal of help or describe passive acceptance of mistreatment as the goal. The ancient ideal distinguishes passions and good feelings; do not erase that nuance by promising emotional suppression or inventing philosopher quotations.",
  },
  cynicism: {
    sources: ["iep-cynics", "apa-cynical-beliefs"],
    claims: [
      "For an unqualified definition, distinguish contemporary distrust of motives from ancient Cynic philosophy; focus on the requested sense when the prompt specifies it.",
      "Contemporary cynicism may presume selfish or dishonest motives. Checking evidence about a particular claim is a useful contrast, without asserting that every skeptical or cynical person behaves identically.",
      "Ancient Cynics pursued an ethical way of life emphasizing virtue and questioning convention; this is not the claim that everyone is dishonest or nothing matters.",
    ],
    review: "Do not redefine cynicism as merely blaming a whole group for one member's error. Avoid making universal distrust sound like fact. Use a fictional example, not an invented Diogenes anecdote. Do not generalize distrust to older adults or infer poverty from a person's attitude.",
  },
  money: {
    sources: ["cfpb-wellbeing", "stlouisfed-money"],
    claims: [
      "Answer the actual question. For money's human importance, connect economic exchange with needs, security, goals, choices or supporting others; an economics definition alone may miss that purpose.",
      "Resources, costs, health, obligations and opportunities vary. Money is useful without being a measure of a person's dignity, character or complete well-being.",
      "Use a fictional expense or choice if helpful. State every amount needed, keep arithmetic consistent and distinguish spending from remaining money. Retirement need not end all paid work.",
    ],
    review: "Reject poverty shaming and wealth as moral superiority. Do not guarantee happiness, investment growth or freedom from hardship. Avoid assuming all older adults are wealthy, dependent, married, retired or financially insecure. Keep financial education general.",
  },
  risk: {
    sources: ["finra-risk"],
    claims: [
      "Risk concerns uncertain possible costs or losses; reward is a possible benefit. Separate the chance of an outcome, its size and the person's ability to bear it. Greater risk does not guarantee greater reward.",
      "A nonfinancial decision can use time, effort, relationships or enjoyment. A smaller reversible trial may limit exposure without eliminating downside; do not trivialize another person's time or money.",
      "If using numbers, state gross payout versus net gain and label the order of a ratio. A risk-to-reward ratio compares possible loss to possible net gain; a reward-to-risk ratio reverses that order. A ratio alone is not a probability or a recommendation.",
    ],
    review: "Do not invent odds, promise higher returns, pressure anyone to gamble essential resources or call a trial costless. Distinguish willingness to risk something from capacity to lose it. No specific investment is universally suitable.",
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

export function humanTopicContract(prompt: string): HumanTopicContract | undefined {
  if (missingMaterial(prompt)) return;
  const text = normalize(prompt);
  const topics: HumanTopicId[] = [];
  const incidentalLove = /\b(?:i|we) love\b/.test(text) &&
    !/\b(?:hurt|pain|relationship|partner|spouse|grief|loss|boundar\w*|control|romantic)\b/.test(text);
  const technicalLove = /\blove (?:waves?|numbers?)\b|\btennis\b/.test(text);
  if (!technicalLove && !incidentalLove && (
    /\b(?:love|loving|heartbreak|heartbroken|grief|grieving|bereavement)\b/.test(text) ||
    /\bmiss(?:ing)? (?:a |my |your |one's )?(?:spouse|partner|friend|parent|child)\b/.test(text)
  )) topics.push("love");
  const nonReflectiveDetachment = /\b(?:electron|retina|retinal|adhesive|surface tension|rocket|capsule|satellite|mechanical|weld|bolt|iceberg|molecule|cell|military|army|naval|navy|troops?|soldiers?|armed forces|air force|battalion|platoon|regiment|garrison)\b/.test(text);
  if (/\b(?:detachment|non[- ]?attachment)\b/.test(text) &&
    (!nonReflectiveDetachment || /\b(?:emotional|buddhis\w*|spiritual|feelings?)\b/.test(text))) topics.push("detachment");
  if (/\bstoic(?:ism|s)?\b/.test(text)) topics.push("stoicism");
  if (/\bcynic(?:ism|s|al)?\b/.test(text) ||
    (/\bs[ck]epti(?:cism|cal)\b/.test(text) && /\b(?:motives?|neighbor|neighbour|friend|charit\w*|trust)\b/.test(text))) topics.push("cynicism");
  const moneyMechanism = /\b(?:money supply|money multiplier|money market|money plant|money tree|exchange rate|forex|compound interest|central bank|fractional reserve)\b/.test(text);
  const currencyManufacture = /\b(?:money|banknotes?|currency|bills?)\b/.test(text) &&
    /\b(?:made (?:of|from)|manufactur\w*|print(?:ed|ing)?|mint(?:ed|ing)?|cotton|linen|polymer|holograms?|watermarks?|detectors?|detection|scanners?|ultraviolet|infrared|security features?)\b|\bmaterials?\b.{0,40}\b(?:make|making)\b/.test(text);
  const moneyCalculation = /\b(?:calculate|subtract|multiply|divide|how much (?:money|change)|what (?:is|are) the (?:total|cost|price))\b/.test(text) &&
    /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|dollars?|pounds?|rupees?)\b/.test(text);
  if (!moneyMechanism && !currencyManufacture && !moneyCalculation &&
    /\b(?:money|wealth|poverty|financial (?:well[- ]?being|security|freedom)|poor people|rich people|people (?:in poverty|with little money))\b/.test(text)) topics.push("money");
  const technicalRisk = /\b(?:cyber|encryption|algorithm|epidemiolog\w*|infection|medical|engineering|reactor|earthquake)\b/.test(text);
  if (!technicalRisk && (/\brisk[\s/:–—-]*(?:(?:and|versus|vs\.?)\s+)?(?:reward|return)s?\b/.test(text) ||
    (/\brisks?\b/.test(text) && /\b(?:invest\w*|retirement|savings|gambl\w*|bet|choice|decision|career|hobby|community|neighbo\w*|afford|willing|capacity)\b/.test(text)))) topics.push("risk");
  if (!topics.length) return;
  const selected = [...new Set(topics.flatMap(topic => notes[topic].sources))];
  const background = selected.map(id => ({ id, checked, ...sources[id] }));
  return {
    topics,
    sources: background,
    guidance: [
      "HUMAN-TOPIC CONTRACT: Explain the requested human situation and a useful distinction, with one concrete example and an optional reflection or application. A philosophical interpretation is not a universal scientific mechanism. Do not force a binary moral quiz or a single correct life choice.",
      "Keep essential qualifications at either duration. Respect the person's agency, responsibilities and varied feelings; make examples explicitly hypothetical when inventing people or events. Do not infer marriage, retirement, children, finances, ability or beliefs from age. No diagnoses, treatment promises, invented quotations or current statistics.",
      "Draw comparisons, choices and possible outcomes using the permitted diagram syntax. An arrow must not turn a conditional interpretation into inevitable causation. Labels must retain qualifications such as possible, can or one interpretation. Do not draw a verified brain mechanism, a love chemical, or human worth measured by money. Provide useful visual instructions for every scene and preserve meaning in narration alone.",
      ...topics.map(topic => `${topic.toUpperCase()}: ${notes[topic].claims.join(" ")} REVIEW: ${notes[topic].review}`),
      "SOURCE SELECTION: These are bounded background notes, not automatically applicable citations. Return sourceIds containing only IDs whose stated scope actually supports claims retained in your final lesson. A topic keyword or fictional example alone is not support. Omit unused IDs; never invent an ID or a URL. The conceptual reviewer must check claim-to-source fit and limitations.",
      ...background.map(source => `[${source.id}] ${source.title}. Supported scope: ${source.scope} Limits: ${source.limitations}`),
    ].join("\n\n"),
  };
}

/** Converts explicit reviewed selections, never a keyword match, into links. */
export function humanSourceLinks(contract: HumanTopicContract, usedSourceIds: readonly string[]) {
  const allowed = new Map(contract.sources.map(source => [source.id, source.url]));
  return [...new Set(usedSourceIds.flatMap(id => allowed.has(id) ? [allowed.get(id)!] : []))];
}

// Only flag narrow affirmative constructions. A clear denial or correction in
// the same clause is not an endorsement. This is intentionally not an NLP judge.
function asserted(text: string, pattern: RegExp) {
  const clauses = normalize(text).split(/[.!?;|]+|\s+(?:but|however|instead|nevertheless)\s+/);
  for (const clause of clauses) {
    const matches = clause.matchAll(new RegExp(pattern.source, "gi"));
    for (const match of matches) {
      const before = clause.slice(0, match.index).split(/\s+/).slice(-12).join(" ")
        .replace(/\bnot (?:only|just)\b/g, "");
      const after = clause.slice((match.index ?? 0) + match[0].length);
      if (/\b(?:not|never|cannot|can't|isn't|aren't|doesn't|don't|isnt|arent|doesnt|dont|false|myth|wrong|incorrect|unsupported|untrue|reject|rejects|rejecting)\b/.test(before)) continue;
      if (/^[\s,'"”)]*(?:(?:is|are|was|would be)\s+)?(?:false|a myth|incorrect|unsupported|untrue|not true|not supported|wrong)\b/.test(after)) continue;
      return true;
    }
  }
  return false;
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
  if (has("love") && says(/\b(?:chemically identical|chemically the same|(?:exact(?:ly)? (?:the )?same|identical) (?:neural pathways|brain circuits|brain activity))\b/))
    return "Remove the claim that emotional pain and physical injury are chemically or neurally identical. Explain the human situation; if neuroscience is essential, retain the specific study's qualifications in narration and labels.";
  if (has("love") && says(/\b(?:pain|jealousy|control)\s+(?:is |does )?(?:proves?|proof of|necessary for)\s+(?:real |true )?love\b/))
    return "Do not use pain, jealousy or control as proof of love. Explain care, respect and boundaries without making suffering a requirement.";
  if (has("detachment") && says(/\b(?:means?|requires?)\s+(?:that you |you |us to )?(?:stop(?:ping)? caring|feel(?:ing)? nothing|abandon(?:ing)? (?:your |a )?(?:spouse|child|dependents?)|neglect(?:ing)? (?:your |a )?(?:spouse|child|dependents?))\b/))
    return "State the intended reflective meaning of detachment while keeping care and responsibility. Do not prescribe numbness, neglect or abandoning a dependent.";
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
  if ((has("risk") || has("money")) && says(/\b(?:guarantees?|ensures?)\s+(?:a\s+)?(?:higher|bigger|greater|positive)\s+(?:returns?|rewards?|profit)\b/))
    return "State that the benefit is possible, not guaranteed. Keep chance, loss size and ability to bear loss distinct; do not infer a probability from a risk/reward ratio.";
  for (const scene of lesson.scenes) {
    const visual = normalize(scene.visual);
    if (has("risk") && visual.startsWith("flow|") && /\brisk\b/.test(visual) && /\b(?:reward|return|profit)\b/.test(visual) &&
      !/\b(?:possible|may|might|can|could|uncertain|not|no)\b/.test(visual))
      return "Replace the unqualified risk-to-reward flow with a comparison of possible loss and possible benefit. A causal arrow must not imply that taking risk produces a reward.";
    if (has("love") && /^flow\|(?:pain|jealousy|control)\|(?:true |real )?love(?:\||$)/.test(visual))
      return "Replace the pain/control-to-love diagram. The drawing must not imply that suffering or coercion proves love.";
  }
  if (lesson.scenes.some(scene => !scene.visual.trim()))
    return "Give each scene a useful permitted diagram with concrete, qualified labels. Do not let an empty visual turn this human explanation into unrelated fallback imagery.";
}
