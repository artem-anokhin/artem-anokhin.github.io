/**
 * «Скажи Фоку»: on-device rules used when AI is off (and as the fallback when it fails).
 * Facts are only proposals for the evening draft; nothing is saved until the person confirms.
 */

import { normalize } from "./crisis";

export type SayMessage = { id: number; role: "me" | "bot"; text: string; at: number; ai?: boolean; source?: string };

/** One short, calm template reply. «связано», never «вызывает»; no advice that needs a doctor. */
export function localReply(text: string): string {
  const t = normalize(text);
  if (/(лег|лёг|уснул|спал|сон|не выспал)/.test(t)) return "Записал. Сон часто связан с тем, как идёт день. Вечером соберу это в черновик Минутки.";
  if (/(кофе|энергетик|чай)/.test(t)) return "Записал про кофеин. Вечером посмотрим вместе, как он связан с твоим днём.";
  if (/(устал|вареный|варёный|нет сил|разбит)/.test(t)) return "Звучит утомительно. Если получится — короткая пауза или прогулка. Я добавлю это в черновик дня.";
  if (/(стресс|тревож|нервн|экзамен|дедлайн)/.test(t)) return "Похоже, день напряжённый. Можно попробовать минуту дыхания 4–6. Я запомню это для черновика.";
  return "Записал. Вечером соберу всё в черновик Минутки — поправишь, если что не так.";
}

/** Proposed facts for «Я понял так…» from the day's own messages (rules, not AI). */
export function draftFacts(texts: string[]): string[] {
  const t = normalize(texts.join(" "));
  const out: string[] = [];
  const slept = t.match(/спал\p{L}*\s+(\d{1,2})/u);
  if (slept) out.push(`Сон ~${slept[1]} ч`);
  else if (/лег\s+в\s+(два|три|четыре|пять|[2-5])\s/.test(t) || /не выспал/.test(t)) out.push("Сон короткий");
  const coffee = t.match(/(\d|два|две|три|четыре)\s+(кофе|чашк\p{L}*)/u);
  if (coffee) out.push(`Кофе ×${({ два: 2, две: 2, три: 3, четыре: 4 } as Record<string, number>)[coffee[1]!] ?? coffee[1]}`);
  else if (/кофе/.test(t)) out.push("Кофе");
  if (/(стресс|тревож|нервн|паник)/.test(t)) out.push("Стресс высокий");
  if (/(устал|вареный|нет сил|разбит|сонн)/.test(t)) out.push("Энергия низкая");
  if (/(гулял|прогулк|спорт|трениров|бегал)/.test(t)) out.push("Была активность");
  return out;
}

/** Text of the saved note after «Да, сохранить». */
export function draftNote(facts: string[]): string {
  return `Черновик дня: ${facts.join(", ")}`;
}
