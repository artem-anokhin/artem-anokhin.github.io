/** Name of the growth phase for a focus session's progress (0–1), shown under the timer. */
export function sproutPhase(p: number): string {
  if (p < 0.12) return "Семя просыпается";
  if (p < 0.32) return "Пробивается росток";
  if (p < 0.52) return "Раскрываются листья";
  if (p < 0.72) return "Росток крепнет";
  if (p < 0.9) return "Набирается бутон";
  if (p < 1) return "Скоро распустится";
  return "Распустился";
}
