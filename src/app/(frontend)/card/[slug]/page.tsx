import { PublicStory } from "@/league/components/PublicStory";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Users } from "lucide-react";
import { PageHeader, PageFooter } from "@/league/components/chrome";
import { getCard } from "@/league/server/data";
import { cardNumber, quests } from "@/league/domain/quests";
import { PublicPull } from "@/league/components/PublicPull";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() {
  return [];
}

async function load({ params }: Props) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  return (await getCard(slug)) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const card = await load(props);
  const title = `${card.handle || "A builder"} pulled ${card.tier} · ${card.test?.fix ? "Community Fix" : quests[card.quest].title} on PostQuest`;
  const url = `/card/${card.slug}`;
  const images = [{ url: `${url}/preview`, width: 1200, height: 630, alt: card.story }];
  return {
    title,
    description: card.story,
    openGraph: { type: "article", title, description: card.story, url, images },
    twitter: { card: "summary_large_image", title, description: card.story, images },
  };
}

export default async function CardPage(props: Props) {
  const card = await load(props);
  return (
    <>
      <PageHeader />
      <main className="league-bounds public-pull">
        <div className="stage">
          <div className="w-[68%] max-w-[360px] -rotate-3">
            <PublicPull card={card} />
          </div>
        </div>
        <article>
          <span className="dymo small">
            No. {cardNumber(card.quest)} / 08 · {card.tier}
          </span>
          <h1 className="page-title">{card.test?.fix ? "Community Fix" : quests[card.quest].title}</h1>
          <p className="byline">{card.handle || "Hackathon builder"}</p>
          <PublicStory key={card.slug} card={card} />
          <div className="team-actions mt-8">
            <Link className="tomato" href="/#packs">
              Open your own pack <ArrowRight size={18} />
            </Link>
            {card.team && (
              <Link className="line-button" href={`/team/${card.team.slug}`}>
                <Users size={17} />
                {card.team.name}
              </Link>
            )}
          </div>
        </article>
      </main>
      <PageFooter />
    </>
  );
}
