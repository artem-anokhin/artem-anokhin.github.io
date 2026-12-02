import { Oskin } from "@/components/brand/Oskin";
import { PageHeader } from "@/components/PageHeader";
import { InsightsTabs } from "@/components/insights/InsightsTabs";
import { LibraryScreen } from "@/components/library/LibraryScreen";
import { FeatureCard } from "@/components/ui/kit";

export const metadata = { title: "Полка знаний · FocusAI" };

export default function Page() {
  return (
    <div>
      <PageHeader title="Полка знаний" />
      <FeatureCard tone="soft" className="-mt-1 min-h-[132px]" art={<Oskin stage={3} mood="calm" prop="book" size={88} />}>
        <p className="type-body text-ink">Короткие карточки, у каждой есть источник.</p>
        <p className="mt-1 type-caption text-ink-2">Чтобы открыть источник, нужен интернет.</p>
      </FeatureCard>
      <InsightsTabs current="library" className="mt-4" />
      <LibraryScreen />
    </div>
  );
}
