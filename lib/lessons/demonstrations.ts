/** Parse the same small, closed drawing vocabulary in the writer and the renderer.
 * No geometry or markup comes from the writer. */
export function demonstration(kind: string, labels: string[]) {
  if (
    kind === "choice" &&
    labels.length === 2 &&
    labels.every((s) => s.length > 0 && s.length <= 22) &&
    labels[0].toLowerCase() !== labels[1].toLowerCase()
  )
    return { kind, options: labels } as const;
  if (kind === "contrast" && labels.length === 1 && /^[a-z0-9][a-z0-9 .!?'-]{0,21}$/i.test(labels[0])) {
    return { kind, word: labels[0] } as const;
  }
  if (kind === "perspective" && labels.length === 1 && labels[0] === "tracks") return { kind } as const;
  if (kind === "shadow" && labels.length === 1 && ["near", "far"].includes(labels[0])) {
    return { kind, close: labels[0] === "near" } as const;
  }
  if (
    kind === "numberline" &&
    labels.length === 3 &&
    labels.every((n) => /^(?:0|[1-9]\d?|100)$/.test(n)) &&
    new Set(labels).size === labels.length
  ) {
    return { kind, points: labels.map(Number).sort((a, b) => a - b) } as const;
  }
}
