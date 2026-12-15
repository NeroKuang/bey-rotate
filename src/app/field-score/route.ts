import { readFile } from "node:fs/promises";
import path from "node:path";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { bladeNames, productAliases } from "@/lib/catalog/field-tw";
import { prisma } from "@/lib/prisma";
import { products as fieldProducts } from "@/lib/catalog/field-tw-data.json";
import { readBook } from "../../../public/field-ui/book.js";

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

export async function GET(request: Request) {
  const demo = new URL(request.url).searchParams.get("mode") === "trial";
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
    demo
      ? null
      : prisma.fieldBook.findUnique({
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
  const productKeys = Object.fromEntries(productAliases);
  const data = JSON.stringify({
    account,
    parts,
    book,
    bladeNames,
    productKeys,
    fieldProducts,
    demo,
  }).replaceAll("<", "\\u003c");
  return new Response(
    template.replace("__FIELD_DATA__", () => data),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://go-shoot.github.io/x/img/blade/; base-uri 'none'; form-action 'self'; frame-ancestors 'self'; object-src 'none'",
      },
    },
  );
}

const maxBytes = 8 * 1024 * 1024;

// Apply the same limit to streamed requests as to those with Content-Length.
async function readPayload(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw new RangeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw new RangeError();
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(text + decoder.decode(), (k, v) => {
    if (["__proto__", "constructor", "prototype"].includes(k))
      throw new SyntaxError();
    return v;
  });
}

export async function PUT(request: Request) {
  const account = await player();
  if (!account) return new Response(null, { status: 401 });
  const mediaType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (mediaType !== "application/json")
    return new Response(null, { status: 415 });
  if (new URL(request.url).searchParams.get("mode") === "trial")
    return new Response(null, { status: 403 });
  let body;
  try {
    body = await readPayload(request);
  } catch (err) {
    return new Response(null, {
      status: err instanceof RangeError ? 413 : 400,
    });
  }
  if (!body || body.account !== account)
    return new Response(null, { status: 403 });
  const { version } = body;
  if (!Number.isSafeInteger(version) || version < 0 || version >= 2147483647)
    return new Response(null, { status: 400 });
  let state;
  try {
    // Validate every round, slot and score before advancing the version.
    state = readBook(body.state);
  } catch {
    return new Response(null, { status: 400 });
  }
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
