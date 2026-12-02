import { PageHeader } from "@/components/PageHeader";
import { HabitsScreen } from "@/components/habits/HabitsScreen";

export const metadata = { title: "Привычки · FocusAI" };

export default function Page() {
  return (
    <>
      <PageHeader back="/" title="Привычки" lead="До 5 привычек. Считаем листья за неделю, без серий: пропуск дня — не провал." />
      <HabitsScreen />
    </>
  );
}
