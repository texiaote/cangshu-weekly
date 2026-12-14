import { NOTION_REVALIDATE_SECONDS, readServerEnv, resolveNotionImageUrl } from "@/data/notion-source.mjs";

type NotionImageContext = {
  params: Promise<{ pageId: string; slot: string }>;
};

function notionFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    next: { revalidate: NOTION_REVALIDATE_SECONDS },
  });
}

export async function GET(_request: Request, context: NotionImageContext): Promise<Response> {
  const { pageId, slot } = await context.params;
  const target = await resolveNotionImageUrl({
    token: readServerEnv("NOTION_TOKEN"),
    pageId,
    slot,
    issuesDataSourceId: readServerEnv("NOTION_ISSUES_DATA_SOURCE"),
    entriesDataSourceId: readServerEnv("NOTION_ENTRIES_DATA_SOURCE"),
    fetchImpl: notionFetch,
  });
  if (!target) return new Response(null, { status: 404 });
  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      "Cache-Control": "public, max-age=60",
    },
  });
}
