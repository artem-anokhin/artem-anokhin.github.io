import { PageHeader } from "@/components/PageHeader";
import { HistoryScreen } from "@/components/history/HistoryScreen";

export const metadata = { title: "История · FocusAI" };

export default function Page() {
  return (
    <>
      <PageHeader back="/" title="История" />
      <p className="-mt-3 mb-6 type-caption text-muted">Баллы фокуса и настроение за 30 дней</p>
      <HistoryScreen />
    </>
  );
}
