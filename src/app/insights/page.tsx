import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { InsightsTabs } from "@/components/insights/InsightsTabs";

export const metadata = { title: "Открытия · FocusAI" };

export default function Page() {
  return (
    <>
      <header>
        <h1 className="type-display text-ink">Открытия</h1>
        <p className="mt-1 type-caption text-muted">Моя инструкция — то, что подтвердилось на тебе</p>
      </header>
      <InsightsTabs current="insights" className="mt-4 mb-6" />
      <InsightsScreen />
    </>
  );
}
