import { PageHeader } from "@/components/PageHeader";
import { GoalsTabs } from "@/components/goals/GoalsTabs";
import { NotesScreen } from "@/components/goals/NotesScreen";

export const metadata = { title: "Заметки · FocusAI" };

export default function Page() {
  return (
    <>
      <PageHeader back="/" title="Заметки" lead="Мысли, идеи, что получилось за день. Видишь только ты." />
      <GoalsTabs current="notes" />
      <NotesScreen />
    </>
  );
}
