import { describe, expect, it } from "vitest";
import { draftFacts, draftNote, localReply } from "./say";

describe("say rules", () => {
  it("proposes facts from the day's own words", () => {
    expect(draftFacts(["опять лёг в три, весь день как варёный", "выпил три кофе"])).toEqual(["Сон короткий", "Кофе ×3", "Энергия низкая"]);
    expect(draftFacts(["спал 5 часов, стресс перед экзаменом"])).toEqual(["Сон ~5 ч", "Стресс высокий"]);
    expect(draftFacts(["просто день"])).toEqual([]);
  });
  it("replies with «связано», never «вызывает»", () => {
    const r = localReply("спал мало");
    expect(r).toMatch(/связан/);
    expect(r).not.toMatch(/вызыва/);
  });
  it("builds the note text", () => {
    expect(draftNote(["Сон ~5 ч", "Кофе ×3"])).toBe("Черновик дня: Сон ~5 ч, Кофе ×3");
  });
});
