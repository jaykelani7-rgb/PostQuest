import type { PublicCard } from "../server/data";
import { ideaFor } from "../domain/quests";
import { TradingCard } from "./TradingCard";

export function PublicPull({ card }: { card: PublicCard }) {
  return (
    <TradingCard
      idea={ideaFor(card.quest)!}
      draft={{ story: card.story, detail: card.detail, question: card.question }}
      handle={card.handle}
      fix={card.test?.fix}
      tier={card.tier}
      earned={card.traits}
      art={card.art?.url}
      before={card.art?.pair ? card.art.url : null}
    />
  );
}
