import Link from "next/link";
import { ListingCard } from "@/components/listings/listing-card";
import { TournamentCard } from "@/components/tournaments/tournament-card";
import { BeyHeroBanner } from "@/components/layout/bey-hero-banner";
import { BeyEmptyState } from "@/components/layout/bey-empty-state";
import { sortListings } from "@/lib/listing-sort";
import { LISTING_TYPES } from "@/lib/constants";
import { fetchPublicListings } from "@/lib/queries/listings";
import { fetchHomepageTournaments } from "@/lib/queries/tournaments";

export const revalidate = 60;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const params = await searchParams;
  const [listings, tournaments] = await Promise.all([
    fetchPublicListings({
      type: params.type,
      limit: 36,
    }),
    fetchHomepageTournaments(6),
  ]);
  const sorted = sortListings(listings, "hot");

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <BeyHeroBanner
        title="戰鬥陀螺 X 交易平台"
        description="刊登出售、徵求或交換。平台不代收代付，請透過站內私訊或賣家提供的方式聯絡。"
      >
        <div className="flex flex-wrap gap-2">
          <a href="/field-score" className="bey-btn-secondary">場邊戰績</a>
          <Link href="/listings" className="bey-btn-primary">
            瀏覽市集
          </Link>
          <Link href="/listings/new" className="bey-btn-secondary">
            我要刊登
          </Link>
          <Link href="/catalog" className="bey-btn-secondary">
            產品目錄
          </Link>
          <Link href="/tournaments" className="bey-btn-secondary">
            賽事一覽
          </Link>
        </div>
      </BeyHeroBanner>

      <section className="mb-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">賽事一覽</h2>
            <p className="text-sm text-zinc-500">對戰賽事、報名資訊與行事曆</p>
          </div>
          <div className="flex gap-2 text-sm">
            <Link href="/tournaments" className="underline">
              查看全部
            </Link>
            <Link href="/tournaments/calendar" className="text-zinc-500 underline">
              行事曆
            </Link>
          </div>
        </div>
        {tournaments.length === 0 ? (
          <BeyEmptyState
            title="尚無公開賽事"
            description="主辦人發布後會顯示於此。"
            action={{ href: "/tournaments", label: "前往賽事頁" }}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {tournaments.map((t) => (
              <TournamentCard key={t.id} tournament={t} />
            ))}
          </div>
        )}
      </section>

      <h2 className="text-lg font-semibold mb-4">最新刊登</h2>

      <div className="flex gap-2 mb-4 flex-wrap">
        <FilterChip href="/" label="全部" active={!params.type} />
        {LISTING_TYPES.map((t) => (
          <FilterChip
            key={t.value}
            href={`/?type=${t.value}`}
            label={t.label}
            active={params.type === t.value}
          />
        ))}
      </div>

      {sorted.length === 0 ? (
        <BeyEmptyState
          title="尚無刊登"
          description="成為第一個賣家，讓社群開始交易吧。"
          action={{ href: "/listings/new", label: "建立刊登" }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sorted.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={active ? "bey-chip-active" : "bey-chip-inactive"}
    >
      {label}
    </Link>
  );
}
