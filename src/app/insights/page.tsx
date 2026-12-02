import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { InsightsTabs } from "@/components/insights/InsightsTabs";

export const metadata = { title: "Моя инструкция · FocusAI" };

export default function Page() {
  return (
    <>
      <header>
        <p className="text-[13px] font-bold text-muted">Открытия</p>
        <h1 className="mt-0.5 type-display text-ink">Моя инструкция</h1>
      </header>
      <InsightsTabs current="insights" className="mt-4 mb-6" />
      <InsightsScreen />
    </>
  );
}
