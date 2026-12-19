import assert from "node:assert/strict";
import { configureHumanEvaluation } from "./quality/human-evaluation-provider";

const original = { ...process.env };
function reset() {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, original, {
    ANTHROPIC_API_KEY: "fixture-do-not-spend",
    ANTHROPIC_AUTH_TOKEN: "fixture-do-not-send",
    ANTHROPIC_BASE_URL: "https://unused.invalid",
  });
  for (const key of ["AWS_REGION", "AWS_DEFAULT_REGION", "VIDLASH_BEDROCK_MODEL_WRITER", "VIDLASH_BEDROCK_MODEL_JUDGE"]) delete process.env[key];
}
const settings = {
  AWS_REGION: "us-east-1",
  VIDLASH_BEDROCK_MODEL_WRITER: "us.anthropic.claude-opus-5-5",
  VIDLASH_BEDROCK_MODEL_JUDGE: "us.anthropic.claude-sonnet-5-5",
};
try {
  for (const provider of [undefined, "anthropic", "openai", "BEDROCK"]) {
    reset();
    assert.throws(() => configureHumanEvaluation("hosted", provider, settings), /require --provider bedrock/);
    assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
    assert.equal(process.env.ANTHROPIC_AUTH_TOKEN, undefined);
    assert.equal(process.env.VIDLASH_AI_LIVE, "0");
  }
  reset();
  assert.throws(() => configureHumanEvaluation("hosted", "bedrock", { ...settings, ANTHROPIC_API_KEY: "fixture-production-key" }), /without direct API credentials/);
  assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
  assert.equal(process.env.VIDLASH_AI_LIVE, "0");
  for (const omitted of Object.keys(settings)) {
    reset();
    const missing: Record<string, string> = { ...settings };
    delete missing[omitted];
    assert.throws(() => configureHumanEvaluation("hosted", "bedrock", missing), /Explicit AWS region/);
    assert.equal(process.env.VIDLASH_AI_LIVE, "0");
  }
  for (const invalid of ["claude-opus-5-5", "https://unused.invalid/model", "arn:aws:bedrock:us-east-1:000000000000:inference-profile/example"]) {
    reset();
    assert.throws(() => configureHumanEvaluation("hosted", "bedrock", { ...settings, VIDLASH_BEDROCK_MODEL_WRITER: invalid }), /model IDs are required/);
  }
  reset();
  const oldDatabase = process.env.DATABASE_URL;
  const result = configureHumanEvaluation("hosted", "bedrock", { ...settings, DATABASE_URL: "do-not-load", AWS_ACCESS_KEY_ID: "do-not-load", VIDLASH_LESSON_PROVIDER: "anthropic" });
  assert.deepEqual(result, { billingProvider: "aws-bedrock", region: "us-east-1", writerModel: settings.VIDLASH_BEDROCK_MODEL_WRITER, judgeModel: settings.VIDLASH_BEDROCK_MODEL_JUDGE });
  assert.equal(process.env.VIDLASH_LESSON_PROVIDER, "bedrock");
  assert.equal(process.env.VIDLASH_AI_LIVE, "1");
  assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
  assert.equal(process.env.ANTHROPIC_BASE_URL, undefined);
  assert.equal(process.env.DATABASE_URL, oldDatabase);
  assert.notEqual(process.env.AWS_ACCESS_KEY_ID, "do-not-load");
  for (const writer of ["off", "local"] as const) {
    reset();
    assert.deepEqual(configureHumanEvaluation(writer, undefined), { billingProvider: null });
    assert.equal(process.env.VIDLASH_AI_LIVE, "0");
    assert.equal(process.env.ANTHROPIC_API_KEY, undefined);
    assert.throws(() => configureHumanEvaluation(writer, "bedrock"), /only valid for hosted/);
  }
  console.log("PASS evaluation provider guard: explicit Bedrock only, direct credentials removed/rejected, required model configuration and isolated settings.");
} finally {
  for (const key of Object.keys(process.env)) delete process.env[key];
  Object.assign(process.env, original);
}
