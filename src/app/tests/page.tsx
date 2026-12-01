import { Oskin } from "@/components/brand/Oskin";
import { TestsHub } from "@/components/tests/TestsHub";

export const metadata = { title: "Мини-тесты · FocusAI" };

export default function Page() {
  return (
    <>
      <header className="night mb-6 flex items-end gap-3 overflow-hidden rounded-[28px] px-5 pt-5">
        <div className="min-w-0 flex-1 pb-5">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-night-ink">Мини-тесты</h1>
          <p className="mt-2 text-[15px] text-night-muted">Внимание, контроль и память за пару минут. Следи за своей динамикой.</p>
        </div>
        <Oskin stage={2} mood="focused" size={96} className="shrink-0" />
      </header>
      <TestsHub />
    </>
  );
}
