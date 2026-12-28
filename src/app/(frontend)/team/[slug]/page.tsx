import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, PageFooter } from "@/league/components/chrome";
import { getTeam, getTeamCards } from "@/league/server/data";
import { JoinTeam } from "@/league/components/TeamPanel";
import { PublicPull } from "@/league/components/PublicPull";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return [];
}

async function load({ params }: Props) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  return (await getTeam(slug)) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const team = await load(props);
  return {
    title: `${team.name} · Team deck · PostQuest`,
    description: "Join the deck and share your hackathon cards.",
  };
}

export default async function TeamPage(props: Props) {
  const team = await load(props);
  const cards = await getTeamCards(team.id);
  return (
    <>
      <PageHeader />
      <main className="league-bounds min-h-[80vh] py-16">
        <span className="dymo small">
          Team deck · {cards.length} {cards.length === 1 ? "card" : "cards"}
        </span>
        <h1 className="page-title">{team.name}</h1>
        <p className="mb-6 max-w-xl text-lg">
          Anyone can view this deck and join. Create a public card link after joining to add your pull. Your
          drafts stay in your browser.
        </p>
        <JoinTeam team={{ name: team.name, slug: team.slug }} />
        {cards.length ? (
          <ul className="deck-grid">
            {cards.map((card) => (
              <li key={card.slug}>
                <Link href={`/card/${card.slug}`} className="block">
                  <PublicPull card={card} />
                  <p className="byline mt-5 text-center">{card.handle || "Hackathon builder"}</p>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-12 rounded-2xl border-2 border-dashed p-10 text-center text-xl">
            The first pocket is waiting for a card.
          </p>
        )}
      </main>
      <PageFooter />
    </>
  );
}
