import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireVerifiedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateTournament } from "@/app/actions/tournaments";
import { TournamentForm } from "@/components/tournaments/tournament-form";
import { TournamentPosterUploader } from "@/components/tournaments/tournament-poster-uploader";
import { BeyHeroBanner } from "@/components/layout/bey-hero-banner";

const ERRORS: Record<string, string> = {
  title: "請填寫賽事名稱。",
  region: "請選擇地區。",
  starts_at: "請填寫開始時間。",
  registration: "請填寫報名方式。",
};

export default async function EditTournamentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const auth = await requireVerifiedUser();
  if (auth.error === "login") redirect("/login");
  if (auth.error === "verify") redirect("/login?error=verify");
  if (auth.error === "onboarding") redirect("/onboarding");
  if (auth.error === "banned") redirect("/");

  const { id } = await params;
  const sp = await searchParams;

  const row = await prisma.tournament.findUnique({ where: { id } });
  if (!row || row.organizerId !== auth.user.id) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <BeyHeroBanner
        title="編輯賽事"
        description="更新資訊或上傳宣傳圖。公開後會出現在首頁與賽事列表。"
      />
      {sp.error && (
        <p className="mb-4 text-sm text-red-600">{ERRORS[sp.error] ?? sp.error}</p>
      )}
      <TournamentPosterUploader
        tournamentId={id}
        currentUrl={row.posterPath}
      />
      <div className="mt-6">
        <TournamentForm
          action={updateTournament}
          isEdit
          initial={{
            id: row.id,
            title: row.title,
            description: row.description,
            prizes: row.prizes,
            region: row.region,
            venue: row.venue,
            starts_at: row.startsAt.toISOString(),
            ends_at: row.endsAt?.toISOString() ?? null,
            registration_method: row.registrationMethod,
            registration_url: row.registrationUrl,
            registration_deadline: row.registrationDeadline?.toISOString() ?? null,
            contact_info: row.contactInfo,
            format: row.format,
            entry_fee: row.entryFee,
            max_participants: row.maxParticipants,
            rules: row.rules,
            status: row.status,
          }}
        />
      </div>
      <p className="mt-4 text-sm">
        <Link href={`/tournaments/${id}`} className="underline">
          返回賽事頁
        </Link>
      </p>
    </div>
  );
}
