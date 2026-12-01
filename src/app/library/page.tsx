import { Oskin } from "@/components/brand/Oskin";
import { InsightsTabs } from "@/components/insights/InsightsTabs";
import { LibraryScreen } from "@/components/library/LibraryScreen";

export const metadata = { title: "Полка знаний · FocusAI" };

export default function Page() {
  return (
    <div className="space-y-6">
      <header className="flex items-end gap-3 overflow-hidden rounded-[28px] bg-steppe px-5 pt-5">
        <div className="min-w-0 flex-1 pb-5">
          <h1 className="font-display text-[28px] leading-[1.15] font-bold text-ink">Полка знаний</h1>
          <p className="mt-2 text-[15px] text-ink">Короткие карточки, у каждой есть источник. Чтобы открыть источник, нужен интернет.</p>
        </div>
        <Oskin stage={3} mood="calm" prop="book" size={104} className="shrink-0" />
      </header>
      <InsightsTabs current="library" />
      <LibraryScreen />
    </div>
  );
}
