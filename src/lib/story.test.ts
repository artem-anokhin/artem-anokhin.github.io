import { describe, expect, it } from "vitest";
import { localParse, sanitizeParse } from "./story";

const STORY =
  "Я сейчас работаю и учусь в университете на втором курсе. Времени совсем не хватает. Уже месяц хочу записаться в качалку, а руки не доходят. Сплю в среднем часов 5-6, засиживаемся в звонке до ночи";

describe("localParse (no-AI mode)", () => {
  it("finds facts, a goal and rough sphere pre-fills without AI", () => {
    const p = localParse(STORY);
    expect(p.ai).toBe(false);
    expect(p.facts).toEqual(
      expect.arrayContaining([
        { label: "Кто ты", text: "Учёба + работа" },
        { label: "Сон · факт", text: "~5–6 ч" },
        { label: "Режим", text: "Мало времени на себя" },
      ]),
    );
    expect(p.goals).toEqual(["Начать ходить в зал"]);
    expect(p.spheres).toMatchObject({ sleep: 4, rest: 3, activity: 3 });
    expect(p.questions).toEqual([]);
  });
});

describe("sanitizeParse (AI answer)", () => {
  it("keeps the valid shape, caps questions at two and drops bad spheres", () => {
    const p = sanitizeParse({
      facts: [{ label: "Сон", text: "~5 ч" }, { label: "", text: "x" }],
      goals: ["Зал", 5],
      spheres: { sleep: 4, rest: 0, fly: 5 },
      questions: [{ text: "a?", options: ["1"] }, { text: "b?" }, { text: "c?" }],
    });
    expect(p).toMatchObject({ facts: [{ label: "Сон", text: "~5 ч" }], goals: ["Зал"], spheres: { sleep: 4 }, ai: true });
    expect(p!.questions).toHaveLength(2);
  });
  it("rejects malformed answers", () => {
    expect(sanitizeParse(null)).toBeNull();
    expect(sanitizeParse({ facts: "x" })).toBeNull();
  });

  it("understands a tired day in plain words and asks one question", () => {
    const p = localParse("Сегодня у меня было какое-то разбитое странное настроение не знаю я мало поспал Мало ел и в общем Мало чего хотелось");
    expect(p.facts).toEqual([
      { label: "Сон", text: "Мало спишь" },
      { label: "Питание", text: "Мало ешь" },
      { label: "Состояние", text: "Разбитость, мало желания что-то делать" },
    ]);
    expect(p.spheres).toEqual({ sleep: 4, food: 4, mind: 4 });
    expect(p.questions).toEqual([{ text: "Сколько примерно ты спишь в обычную ночь?", options: ["Меньше 6 ч", "6–7 ч", "7–8 ч", "Больше 8 ч"] }]);
    expect(p.ai).toBe(false);
  });
  it("asks about duration when only the mood is low", () => {
    expect(localParse("всё надоело, нет сил").questions[0]!.text).toMatch(/только сегодня/);
  });
});
