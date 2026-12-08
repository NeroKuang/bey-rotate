import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { TournamentInterestButton } from "@/components/tournaments/tournament-interest-button";
import { mapTournament, tournamentInclude } from "@/lib/queries/tournaments";
import {
  regionLabel,
  tournamentFormatLabel,
} from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default async function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);

  const row = await prisma.tournament.findUnique({
    where: { id },
    include: tournamentInclude,
  });
  if (!row) notFound();

  const isOrganizer = session?.user?.id === row.organizerId;
  const isPublic = row.status === "published" || row.status === "cancelled";
  if (!isPublic && !isOrganizer) notFound();

  const tournament = mapTournament(row);

  let interested = false;
  if (session?.user?.id && row.status === "published") {
    const hit = await prisma.tournamentInterest.findUnique({
      where: {
        tournamentId_userId: {
          tournamentId: id,
          userId: session.user.id,
        },
      },
    });
    interested = !!hit;
  }

  const dateLabel = tournament.ends_at
    ? `${formatDate(tournament.starts_at)} — ${formatDate(tournament.ends_at)}`
    : formatDate(tournament.starts_at);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <p className="text-sm text-zinc-500 mb-4">
        <Link href="/tournaments" className="underline">
          賽事一覽
        </Link>
      </p>

      {tournament.poster_path && (
        <div className="mb-6 overflow-hidden rounded-xl border border-sky-200/60 dark:border-indigo-900/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={tournament.poster_path}
            alt=""
            className="w-full max-h-80 object-cover"
          />
        </div>
      )}

      <h1 className="text-2xl font-bold">{tournament.title}</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {regionLabel(tournament.region)} · {dateLabel}
        {tournament.status === "cancelled" && " · 已取消"}
      </p>

      {tournament.organizer && (
        <p className="mt-2 text-sm">
          主辦：
          <Link href={`/users/${tournament.organizer.id}`} className="underline">
            {tournament.organizer.display_name}
          </Link>
        </p>
      )}

      <dl className="mt-6 space-y-3 text-sm">
        {tournament.venue && (
          <div>
            <dt className="text-zinc-500">地點</dt>
            <dd>{tournament.venue}</dd>
          </div>
        )}
        {tournament.format && (
          <div>
            <dt className="text-zinc-500">賽制</dt>
            <dd>{tournamentFormatLabel(tournament.format)}</dd>
          </div>
        )}
        {tournament.entry_fee && (
          <div>
            <dt className="text-zinc-500">報名費</dt>
            <dd>{tournament.entry_fee}</dd>
          </div>
        )}
        {tournament.max_participants != null && (
          <div>
            <dt className="text-zinc-500">人數上限</dt>
            <dd>{tournament.max_participants} 人</dd>
          </div>
        )}
        <div>
          <dt className="text-zinc-500">報名方式</dt>
          <dd className="whitespace-pre-wrap">{tournament.registration_method}</dd>
        </div>
        {tournament.registration_url && (
          <div>
            <dt className="text-zinc-500">報名連結</dt>
            <dd>
              <a
                href={tournament.registration_url}
                className="underline break-all"
                target="_blank"
                rel="noopener noreferrer"
              >
                {tournament.registration_url}
              </a>
            </dd>
          </div>
        )}
        {tournament.registration_deadline && (
          <div>
            <dt className="text-zinc-500">報名截止</dt>
            <dd>{formatDate(tournament.registration_deadline)}</dd>
          </div>
        )}
        {tournament.contact_info && (
          <div>
            <dt className="text-zinc-500">聯絡方式</dt>
            <dd className="whitespace-pre-wrap">{tournament.contact_info}</dd>
          </div>
        )}
        {tournament.description && (
          <div>
            <dt className="text-zinc-500">說明</dt>
            <dd className="whitespace-pre-wrap">{tournament.description}</dd>
          </div>
        )}
        {tournament.prizes && (
          <div>
            <dt className="text-zinc-500">獎品</dt>
            <dd className="whitespace-pre-wrap">{tournament.prizes}</dd>
          </div>
        )}
        {tournament.rules && (
          <div>
            <dt className="text-zinc-500">規則</dt>
            <dd className="whitespace-pre-wrap">{tournament.rules}</dd>
          </div>
        )}
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        {row.status === "published" && session?.user && (
          <TournamentInterestButton
            tournamentId={id}
            interested={interested}
          />
        )}
        {isOrganizer && (
          <Link href={`/tournaments/${id}/edit`} className="bey-btn-secondary text-sm">
            編輯賽事
          </Link>
        )}
        <Link href="/tournaments/calendar" className="bey-btn-secondary text-sm">
          賽事行事曆
        </Link>
      </div>

      <p className="mt-4 text-xs text-zinc-400">
        {tournament.interest_count} 人標記感興趣
      </p>
    </div>
  );
}
