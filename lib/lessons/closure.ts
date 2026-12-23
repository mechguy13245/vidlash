export const closingDirection = `Close the loop in the final scene within the existing word budget. Resolve the opening question with one concrete takeaway, result, or use of the idea already taught. After the answer is clear, a brief practice or recall question is welcome when the viewer can answer it from the lesson. For a story, land the consequence. Keep any needed qualification. End with a complete thought and a matching visual. Skip filler, calls to like or subscribe, new explanations, and teasers for another video.`;

export function closingIssue(narration: string) {
  if (/(?:^|[.!?]\s+)(?:thanks for watching|thank you for watching|like and subscribe|subscribe for more|follow (?:me |us )?for more|(?:let me know|tell me) in the comments|comment below|stay tuned|see you next time)\b/i.test(narration) ||
      /(?:^|[.!?]\s+)(?:that['’]s it(?: for today)?|now you (?:know|get it))[.!?]*$/i.test(narration)) {
    return "Replace the final scene's sign-off with a specific takeaway or a brief practice question grounded in the lesson. Keep the existing word budget.";
  }
}
