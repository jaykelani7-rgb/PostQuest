import { getCard } from "@/league/server/data";
import { renderPreview } from "@/league/server/preview";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = /^[a-z0-9-]{1,80}$/.test(slug) ? await getCard(slug) : null;
  if (!card) return new Response("Card not found", { status: 404 });
  return renderPreview(card);
}
