/** Evaluation credentials must never be inferred from the application's paid API key. */
export function configureHumanEvaluation(
  writer: "off" | "local" | "hosted",
  provider: string | undefined,
  config: Record<string, string | undefined> = {},
) {
  process.env.VIDLASH_AI_LIVE = "0";
  process.env.VIDLASH_AI_MOCK = "1";
  process.env.VIDLASH_OFFLINE = "1";
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_AUTH_TOKEN;
  delete process.env.ANTHROPIC_BASE_URL;

  if (writer !== "hosted") {
    if (provider) throw new Error("A provider is only valid for hosted evaluation.");
    if (writer === "off") process.env.VIDLASH_LESSON_MODEL = "off";
    return { billingProvider: null };
  }
  if (provider !== "bedrock") throw new Error("Hosted evaluations require --provider bedrock.");
  if (config.ANTHROPIC_API_KEY?.trim() || config.ANTHROPIC_AUTH_TOKEN?.trim())
    throw new Error("Use a Bedrock settings file without direct API credentials.");

  const settings = ["AWS_REGION", "AWS_DEFAULT_REGION", "VIDLASH_BEDROCK_MODEL_WRITER", "VIDLASH_BEDROCK_MODEL_JUDGE"] as const;
  for (const key of settings) if (Object.hasOwn(config, key)) process.env[key] = config[key]?.trim() ?? "";
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;
  const writerModel = process.env.VIDLASH_BEDROCK_MODEL_WRITER;
  const judgeModel = process.env.VIDLASH_BEDROCK_MODEL_JUDGE;
  const modelId = /^(?:(?:us|eu|apac|global)\.)?anthropic\.[a-z0-9][a-z0-9:._-]{1,159}$/;
  if (!region || !/^[a-z]{2}(?:-[a-z0-9]+)+-\d+$/.test(region) ||
      !writerModel || !modelId.test(writerModel) || !judgeModel || !modelId.test(judgeModel))
    throw new Error("Explicit AWS region and Bedrock writer/reviewer model IDs are required.");

  // Never copy credentials, endpoint overrides, database or storage settings.
  // AWS authentication stays with the operator's existing SDK credential chain.
  for (const key of Object.keys(process.env)) if (/^VIDLASH_MODEL_/.test(key)) delete process.env[key];
  process.env.VIDLASH_LESSON_PROVIDER = "bedrock";
  process.env.VIDLASH_LESSON_MODEL = "hosted";
  process.env.VIDLASH_AI_LIVE = "1";
  process.env.VIDLASH_AI_MOCK = "0";
  process.env.VIDLASH_OFFLINE = "0";
  return { billingProvider: "aws-bedrock" as const, region, writerModel, judgeModel };
}
