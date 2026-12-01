import { InsightsScreen } from "@/components/insights/InsightsScreen";
import { InsightsTabs } from "@/components/insights/InsightsTabs";

export const metadata = { title: "Открытия · FocusAI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <header>
        <p className="text-[12px] font-semibold tracking-[.07em] text-leaf-deep uppercase dark:text-leaf">Моя инструкция</p>
        <h1 className="mt-1 font-display text-[34px] leading-tight font-bold text-ink">Открытия</h1>
      </header>
      <InsightsTabs current="insights" />
      <InsightsScreen />
    </div>
  );
}
