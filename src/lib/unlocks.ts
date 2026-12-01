import { db as defaultDb, type FocusDB } from "./db";

/**
 * Features open as Өскін grows. Growth is counted in DAYS WITH A CHECK-IN (not calendar days),
 * so skipping days never takes anything away. Safety and privacy are never locked.
 */
export type FeatureId =
  | "minutka"
  | "plan"
  | "focus"
  | "breathe"
  | "tests"
  | "insights"
  | "experiment"
  | "stats"
  | "recipe"
  | "habits"
  | "goals"
  | "chapter";

export interface Branch {
  /** Stage index 0..4 (семя … цветёт). */
  stage: number;
  /** Days with a check-in needed to open this branch. */
  days: number;
  name: string;
  features: readonly FeatureId[];
}

export const BRANCHES: readonly Branch[] = [
  { stage: 0, days: 0, name: "Семя", features: ["minutka", "plan"] },
  { stage: 1, days: 3, name: "Росток", features: ["focus", "breathe", "tests"] },
  { stage: 2, days: 7, name: "Саженец", features: ["insights", "experiment", "stats"] },
  { stage: 3, days: 14, name: "Дерево", features: ["recipe", "habits", "goals"] },
  { stage: 4, days: 30, name: "Цветёт", features: ["chapter"] },
];

export const FEATURE_LABEL: Record<FeatureId, string> = {
  minutka: "Минутка",
  plan: "План недели",
  focus: "Тихий заход",
  breathe: "Дыхание 4–6",
  tests: "Мини-тесты",
  insights: "Открытия",
  experiment: "Эксперимент недели",
  stats: "Статистика",
  recipe: "Рецепт плохого дня",
  habits: "Привычки",
  goals: "Цели и заметки",
  chapter: "Итоги главы",
};

export const FEATURE_HINT: Record<FeatureId, string> = {
  minutka: "Отметить день за минуту",
  plan: "Три шага на первую неделю",
  focus: "Фокус на одну задачу: 5, 10, 15 или 25 минут",
  breathe: "Медленное дыхание: вдох 4, выдох 6",
  tests: "Короткие игры на внимание и память",
  insights: "Что в твоих днях связано с фокусом",
  experiment: "Проверить открытие на себе за неделю",
  stats: "Графики сна, настроения и фокуса",
  recipe: "Что помогало тебе в тяжёлые дни",
  habits: "До пяти маленьких привычек",
  goals: "Цели с планом «если…, то…» и заметки",
  chapter: "Сравнение «старт → сейчас»",
};

/** Routes that belong to a feature. Routes not listed here are always open. */
export const ROUTE_FEATURE: readonly (readonly [string, FeatureId])[] = [
  ["/focus/", "focus"],
  ["/breathe/", "breathe"],
  ["/tests/", "tests"],
  ["/test/", "tests"],
  ["/insights/", "insights"],
  ["/stats/", "stats"],
  ["/history/", "stats"],
  ["/habits/", "habits"],
  ["/goals/", "goals"],
  ["/notes/", "goals"],
  ["/week/", "chapter"],
];

export const SHOW_ALL_KEY = "showAllFeatures";
export const SEEN_BRANCH_KEY = "seenBranch";

export interface UnlockState {
  daysWithData: number;
  /** Highest open branch (0..4). */
  branch: number;
  open: ReadonlySet<FeatureId>;
  /** Next branch to open, or null at bloom. */
  next: { branch: Branch; daysLeft: number } | null;
  showAll: boolean;
}

export function unlockState(daysWithData: number, showAll = false): UnlockState {
  const days = Math.max(0, Math.floor(daysWithData));
  let branch = 0;
  for (const b of BRANCHES) if (days >= b.days) branch = b.stage;
  const open = new Set<FeatureId>();
  for (const b of BRANCHES) if (showAll || b.stage <= branch) b.features.forEach((f) => open.add(f));
  const nb = BRANCHES.find((b) => b.stage === branch + 1);
  return { daysWithData: days, branch, open, next: nb ? { branch: nb, daysLeft: nb.days - days } : null, showAll };
}

export function featureForRoute(pathname: string): FeatureId | null {
  const p = pathname.endsWith("/") ? pathname : `${pathname}/`;
  const hit = ROUTE_FEATURE.find(([r]) => p.startsWith(r));
  return hit ? hit[1] : null;
}

export function branchOf(f: FeatureId): Branch {
  return BRANCHES.find((b) => b.features.includes(f))!;
}

export async function loadUnlocks(database: FocusDB = defaultDb): Promise<UnlockState> {
  const [checkins, showAll] = await Promise.all([database.checkins.toArray(), database.settings.get(SHOW_ALL_KEY)]);
  const days = new Set(checkins.map((c) => c.date)).size;
  return unlockState(days, showAll?.value === true);
}

export async function setShowAll(on: boolean, database: FocusDB = defaultDb): Promise<void> {
  await database.settings.put({ key: SHOW_ALL_KEY, value: on });
}

/** Last branch the user has already celebrated (for the «новая ветка» moment). */
export async function getSeenBranch(database: FocusDB = defaultDb): Promise<number> {
  const v = (await database.settings.get(SEEN_BRANCH_KEY))?.value;
  return typeof v === "number" ? v : 0;
}

export async function markBranchSeen(branch: number, database: FocusDB = defaultDb): Promise<void> {
  await database.settings.put({ key: SEEN_BRANCH_KEY, value: branch });
}
