import { readFile } from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { bladeNames, productAliases } from "@/lib/catalog/field-tw";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function player() {
  const session = await getSessionUser();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      emailVerified: true,
      profile: { select: { isBanned: true } },
    },
  });
  return user?.emailVerified && !user.profile?.isBanned ? user.id : null;
}

export async function GET() {
  const account = await player();
  if (!account) redirect("/login?from=field-score");
  const [rows, saved, template] = await Promise.all([
    prisma.catalogPart.findMany({
      select: {
        partType: true,
        abbr: true,
        line: true,
        partGroup: true,
        seriesScope: true,
        nameZh: true,
        searchText: true,
        meta: true,
      },
    }),
    prisma.fieldBook.findUnique({
      where: { userId: account },
      select: { version: true, state: true },
    }),
    readFile(
      path.join(process.cwd(), "src/app/field-score/screen.html"),
      "utf8",
    ),
  ]);
  const parts: Record<string, string[][]> = {};
  for (const p of rows) {
    const slot =
      p.partType === "blade" && p.seriesScope === "cx"
        ? p.partGroup
        : p.partType;
    const key = [p.partType, p.abbr, p.line, p.partGroup].join("|");
    const meta = p.meta as { names?: { chi?: string; eng?: string } } | null;
    const english = meta?.names?.eng?.replaceAll("\\", " ") || "";
    const aliases = p.partGroup === "assist" ? meta?.names?.chi : p.searchText;
    const name = p.partType === "ratchet" ? p.abbr : p.nameZh;
    (parts[slot] ??= []).push([
      key,
      name,
      [
        p.abbr,
        name,
        aliases,
        english,
        productAliases.get(key),
        p.abbr === "R" && slot === "bit" ? "Rush" : "",
        p.abbr,
      ]
        .filter(Boolean)
        .join(" "),
    ]);
  }
  const book = saved ?? {
    version: 0,
    state: { builds: [], records: [], selected: "" },
  };
  const data = JSON.stringify({ account, parts, book, bladeNames }).replaceAll(
    "<",
    "\\u003c",
  );
  return new Response(
    template.replace("__FIELD_DATA__", () => data),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
      },
    },
  );
}

export async function PUT(request: Request) {
  const account = await player();
  if (!account) return new Response(null, { status: 401 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const body = await request.json().catch(() => null);
  if (!body || body.account !== account)
    return new Response(null, { status: 403 });
  const { version, state } = body;
  if (
    !Number.isSafeInteger(version) ||
    version < 0 ||
    !Array.isArray(state?.builds) ||
    !Array.isArray(state?.records)
  )
    return new Response(null, { status: 400 });
  const result =
    version === 0
      ? await prisma.fieldBook.createMany({
          data: [{ userId: account, version: 1, state }],
          skipDuplicates: true,
        })
      : await prisma.fieldBook.updateMany({
          where: { userId: account, version },
          data: { state, version: { increment: 1 } },
        });
  return new Response(null, { status: result.count ? 204 : 409 });
}
