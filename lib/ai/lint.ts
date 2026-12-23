/**
 * Deterministic script checks. They give the critique step external feedback
 * ("scene 3 is 31 words, budget 22: cut 9"), which is what makes a
 * critique-and-rewrite round improve a script instead of flattening it.
 */
import { closingIssue } from "@/lib/lessons/closure";
import { BANNED_PHRASES, type Budget } from "./playbook";
import type { FactSheet, ScriptDraft } from "./schemas";

export type LintIssue = { scene_id: string; rule: string; message: string };

export function words(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

/** Flesch–Kincaid grade level of the whole script. */
export function readingGrade(text: string) {
  const sentences = Math.max(1, (text.match(/[.!?]+/g) ?? []).length);
  const ws = text.split(/\s+/).filter(Boolean);
  if (!ws.length) return 0;
  const syl = ws.reduce((n, w) => n + syllables(w), 0);
  return 0.39 * (ws.length / sentences) + 11.8 * (syl / ws.length) - 15.59;
}

export function lintScript(script: ScriptDraft, budgets: Budget[], facts: FactSheet): LintIssue[] {
  const issues: LintIssue[] = [];
  const add = (scene_id: string, rule: string, message: string) => issues.push({ scene_id, rule, message });
  const claimIds = new Set(facts.claims.map((c) => c.claim_id));
  const factNumbers = new Set(facts.claims.flatMap((c) => c.numbers.map(normNumber)));

  if (script.scenes.length !== budgets.length) {
    add("all", "scene_count", `Script has ${script.scenes.length} scenes; it needs exactly ${budgets.length} (${budgets.map((b) => b.scene_id).join(", ")}).`);
  }

  budgets.forEach((budget, i) => {
    const scene = script.scenes.find((s) => s.scene_id === budget.scene_id);
    if (scene && scene !== script.scenes[i]) add(budget.scene_id, "scene_order", "Keep each scene in its assigned position.");
    if (!scene) {
      add(budget.scene_id, "missing_scene", `Scene ${budget.scene_id} (${budget.beat}) is missing.`);
      return;
    }
    const id = budget.scene_id;
    const n = words(scene.dialogue);
    const isHook = budget.beat === "hook";
    const max = isHook ? budget.words + 2 : Math.round(budget.words * 1.15);
    const min = isHook ? 3 : Math.round(budget.words * 0.8);
    if (n > max) add(id, "word_budget", `Scene ${id} is ${n} words, budget ${budget.words}: cut ${n - budget.words}.`);
    if (n < min) add(id, "word_budget", `Scene ${id} is ${n} words, budget ${budget.words}: add ${budget.words - n}.`);
    if (scene.kind !== budget.kind) add(id, "scene_kind", `Scene ${id} must be ${budget.kind}.`);

    for (const { pattern, label } of BANNED_PHRASES) {
      if (pattern.test(scene.dialogue)) add(id, "banned_phrase", `Scene ${id} uses a banned phrase (${label}). Rewrite that sentence.`);
    }
    if (/\d/.test(scene.dialogue)) {
      add(id, "spoken_numbers", `Scene ${id} has digits in the dialogue. Spell numbers as spoken ("three hundred", not "300").`);
    }
    if (!scene.caption_emphasis.length) {
      add(id, "emphasis", `Scene ${id} needs one caption_emphasis keyword.`);
    }
    for (const k of scene.caption_emphasis) {
      if (!scene.dialogue.toLowerCase().includes(k.toLowerCase())) {
        add(id, "emphasis", `Scene ${id}: emphasis word "${k}" does not appear in the dialogue.`);
      }
    }
    if (words(scene.on_screen_text) > 5) add(id, "on_screen_text", `Scene ${id}: on-screen text is over 5 words.`);
    for (const num of scene.on_screen_text.match(/\d[\d,.]*%?/g) ?? []) {
      if (!factNumbers.has(normNumber(num))) {
        add(id, "unsourced_number", `Scene ${id}: on-screen number "${num}" is not in the fact sheet.`);
      }
    }
    for (const c of scene.claim_ids) {
      if (!claimIds.has(c)) add(id, "unknown_claim", `Scene ${id} cites ${c}, which is not in the fact sheet.`);
    }
    if (budget.beat === "outro") {
      const issue = closingIssue(scene.dialogue);
      if (issue) add(id, "closing", issue);
      if (scene.exit_hook.trim()) add(id, "exit_hook", `Scene ${id} is the end. Leave exit_hook empty.`);
    } else if (budget.beat !== "payoff" && !scene.exit_hook.trim()) {
      add(id, "exit_hook", `Scene ${id} needs an exit_hook: end on a small open question or reveal.`);
    }
  });

  const all = script.scenes.map((s) => s.dialogue).join(" ");
  const grade = readingGrade(all);
  if (grade > 8) add("all", "reading_level", `Reading grade is ${grade.toFixed(1)}; aim for 6 or lower. Shorter sentences, shorter words.`);
  return issues;
}

function normNumber(n: string) {
  return n.replace(/[,\s]/g, "").replace(/\.$/, "");
}
