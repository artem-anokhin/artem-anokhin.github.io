import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { emptyCheckIn, type CheckInData } from "@/lib/checkin";
import { CheckInWizard } from "./CheckInWizard";
import { CheckInSummary } from "./CheckInSummary";

const toSpheres = () => fireEvent.click(screen.getByRole("button", { name: "Дальше: 7 сфер" }));
const openSphere = (title: string) => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${title}`) }));
const saveDay = () => fireEvent.click(screen.getByRole("button", { name: "Сохранить день · +1 лист" }));

describe("CheckInWizard", () => {
  it("pulse vs yesterday writes mood, stress and bedtime; «Готово» saves right away", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    const initial = { ...emptyCheckIn(), answered: [] };
    render(<CheckInWizard initial={initial} mode="study" onSave={onSave} />);
    expect(screen.getByRole("heading", { name: "Быстрый пульс" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Хуже" }));
    fireEvent.click(screen.getByRole("button", { name: "Больше" }));
    fireEvent.click(screen.getByRole("button", { name: "после 2" }));
    expect(screen.getByRole("button", { name: "после 2" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Готово, хватит на сегодня" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0] as CheckInData;
    expect(saved.mind.mood).toBe(initial.mind.mood - 1);
    expect(saved.mind.stress).toBe(initial.mind.stress + 1);
    expect(saved.sleep.bedtime).toBe("02:30");
    expect(saved.answered).toEqual(["sleep", "mind"]);
  });

  it("opens spheres on demand, then saves the answers and catches crisis words", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    render(<CheckInWizard initial={emptyCheckIn()} mode="study" onSave={onSave} />);
    toSpheres();
    expect(screen.getByRole("heading", { name: "7 сфер" })).toBeInTheDocument();
    openSphere("Сон");
    fireEvent.click(screen.getByRole("radio", { name: /5 из 5/ }));
    openSphere("Питание");
    fireEvent.click(screen.getByRole("radio", { name: "Нет" }));
    openSphere("Кофеин и вода");
    fireEvent.click(screen.getByRole("button", { name: "Увеличить: Кофе и энергетики" }));
    expect(screen.getByLabelText("Когда была последняя?")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: /Пара слов о дне/ }), { target: { value: "Иногда не хочу жить" } });
    expect(screen.getByRole("note", { name: "Где найти поддержку" })).toHaveTextContent("111");
    saveDay();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0] as CheckInData;
    expect(saved.sleep.quality).toBe(5);
    expect(saved.food.breakfast).toBe(false);
    expect(saved.caffeine.cups).toBe(1);
    expect(saved.caffeine.lastAt).toBe("14:00");
  });

  it("lets you tell what the day was filled with: chips, own tags, rest type auto-filled", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    render(<CheckInWizard initial={emptyCheckIn()} mode="study" onSave={onSave} recent={{ mind: [], activity: [], work: [], rest: ["Фанфики"] }} />);
    fireEvent.click(screen.getByRole("button", { name: /Лабы/ }));
    toSpheres();
    openSphere("Состояние");
    fireEvent.click(screen.getByRole("button", { name: /Вдохновение/ }));
    openSphere("Активность");
    fireEvent.click(screen.getByRole("button", { name: /Плавание/ }));
    openSphere("Отдых");
    fireEvent.click(screen.getByRole("button", { name: /Манга/ }));
    expect(screen.getByRole("radio", { name: "Хобби" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Фанфики/ }));
    fireEvent.click(screen.getByRole("button", { name: /Своё/ }));
    fireEvent.change(screen.getByLabelText("Своё занятие"), { target: { value: "квиз с друзьями" } });
    fireEvent.click(screen.getByRole("button", { name: "Добавить" }));
    expect(screen.getByRole("button", { name: /Квиз с друзьями/ })).toHaveAttribute("aria-pressed", "true");
    saveDay();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0] as CheckInData;
    expect(saved.mind.kinds).toEqual(["inspired"]);
    expect(saved.activity.kinds).toEqual(["swim"]);
    expect(saved.work.kinds).toEqual(["labs"]);
    expect(saved.rest).toMatchObject({ type: "hobby", kinds: ["manga"], custom: ["Фанфики", "Квиз с друзьями"] });
  });

  it("rest type follows chips over a carried-over type; at most 12 tags", () => {
    const initial = { ...emptyCheckIn(), rest: { type: "physical" as const }, answered: [] };
    render(<CheckInWizard initial={initial} mode="study" onSave={vi.fn()} />);
    toSpheres();
    openSphere("Отдых");
    fireEvent.click(screen.getByRole("button", { name: /Книга/ }));
    expect(screen.getByRole("radio", { name: "Хобби" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /^Ещё/ }));
    const chips = screen.getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "false");
    chips.slice(0, 14).forEach((b) => fireEvent.click(b));
    expect(screen.getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true")).toHaveLength(12);
    expect(screen.getByText(/Не больше 12 отметок/)).toBeInTheDocument();
  });

  it("marks only touched spheres as answered when values were carried over", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    render(<CheckInWizard initial={{ ...emptyCheckIn(), answered: [] }} mode="study" onSave={onSave} />);
    toSpheres();
    expect(screen.getByRole("button", { name: /^Питание.*пропустить/ })).toBeInTheDocument();
    openSphere("Питание");
    fireEvent.click(screen.getByRole("radio", { name: "Нет" }));
    saveDay();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0]?.[0] as CheckInData).answered).toEqual(["food"]);
  });

  it("treats a first check-in with neutral defaults as fully answered", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    render(<CheckInWizard initial={emptyCheckIn()} mode="study" onSave={onSave} />);
    toSpheres();
    saveDay();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect((onSave.mock.calls[0]?.[0] as CheckInData).answered).toBeUndefined();
  });

  it("«Пропустить» leaves a sphere unanswered and undoes changes on it", async () => {
    const onSave = vi.fn<(d: CheckInData) => Promise<void>>().mockResolvedValue();
    const initial = { ...emptyCheckIn(), answered: [] };
    render(<CheckInWizard initial={initial} mode="study" onSave={onSave} />);
    toSpheres();
    openSphere("Питание");
    fireEvent.click(screen.getByRole("radio", { name: "Нет" }));
    fireEvent.click(screen.getByRole("button", { name: "Пропустить" }));
    saveDay();
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0] as CheckInData;
    expect(saved.answered).toEqual([]);
    expect(saved.food.breakfast).toBe(initial.food.breakfast);
  });

  it("keeps answers and shows an error when saving fails", async () => {
    const onSave = vi.fn().mockRejectedValue(new Error("quota"));
    render(<CheckInWizard initial={emptyCheckIn()} mode="work" onSave={onSave} />);
    toSpheres();
    saveDay();
    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось сохранить");
    expect(screen.getByRole("button", { name: "Сохранить день · +1 лист" })).toBeEnabled();
  });
});

describe("CheckInSummary", () => {
  it("lists all 7 spheres and offers editing", () => {
    const onEdit = vi.fn();
    render(<CheckInSummary data={emptyCheckIn()} mode="work" onEdit={onEdit} />);
    expect(screen.getByText("Сон").nextSibling).toHaveTextContent("8 ч, качество 3/5");
    expect(screen.getByText("Работа")).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Изменить/ }));
    expect(onEdit).toHaveBeenCalled();
  });
});
