/** One key per exercise: "Pull-ups", "pull ups" and "Pullup" all match. */
export function normalizeExerciseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map(w => w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)
    .join('')
    .replace(/([^s])s$/, '$1');
}
