import { TestsHub } from "@/components/tests/TestsHub";

export const metadata = { title: "Мини-тесты · FocusAI" };

export default function Page() {
  return (
    <>
      <header className="mb-4">
        <h1 className="type-display text-ink">Мини-тесты</h1>
        <p className="mt-1 type-caption text-muted">Внимание, контроль и память — твоя динамика</p>
      </header>
      <TestsHub />
    </>
  );
}
