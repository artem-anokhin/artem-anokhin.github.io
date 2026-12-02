import { InsightsTabs } from "@/components/insights/InsightsTabs";
import { StatsScreen } from "@/components/stats/StatsScreen";

export const metadata = { title: "Статистика · FocusAI" };

export default function Page() {
  return (
    <>
      <header>
        <h1 className="type-display text-ink">Статистика</h1>
        <p className="mt-1 type-caption text-muted">Твои минуты, тесты и дни — посчитано на этом устройстве</p>
      </header>
      <InsightsTabs current="stats" className="mt-4 mb-6" />
      <StatsScreen />
    </>
  );
}
