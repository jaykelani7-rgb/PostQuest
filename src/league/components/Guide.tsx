"use client";

import { ArrowRight, ArrowUpRight, BookOpenText, Download } from "lucide-react";
import PromptSketch from "./PromptSketch";

const leagueSteps = [
  [
    "kickoff",
    "Pick a pack",
    "Choose one of eight hackathon moments. A tiny fix counts as much as demo day.",
  ],
  [
    "win",
    "Write to raise the rarity",
    "Add a detail, a number, and a question, and keep it tight. Each trait upgrades your pull. Rarity rewards clearer writing, never likes or follower counts.",
  ],
  [
    "demo",
    "Rip, reveal, share",
    "Tear your pack open, share your card, and post it in your own words. Nothing goes live until you choose.",
  ],
] as const;

const research = [
  {
    title: "Start with one specific moment.",
    text: "Fogg’s behavior model brings together motivation, ability, and a prompt. Starters like “What finally worked?” give you a small, concrete task instead of a blank screen.",
    source: "BJ Fogg · Behavior Model",
    url: "https://www.behaviormodel.org/",
  },
  {
    title: "Picture one reader.",
    text: "In a 17-day Facebook study, 71% of 3.9 million users held back at least one draft. The perceived audience appeared to matter. Try writing for a fellow builder first and deciding where to share later.",
    source: "Das & Kramer · Self-Censorship on Facebook, 2013",
    url: "https://research.facebook.com/publications/self-censorship-on-facebook/",
  },
  {
    title: "Let the messy parts in.",
    text: "In a study comparing authentic and idealized posting, participants reported a better mood during their more authentic week. Talk about a wrong turn as freely as a polished demo.",
    source: "Bailey et al. · Nature Communications, 2020",
    url: "https://www.nature.com/articles/s41467-020-18539-w",
  },
  {
    title: "Make room for first-timers.",
    text: "A randomized study of online science discussions found more newcomers participated when expectations were clear. For a hackathon, try inviting people to share a single unfinished detail, with no demo required.",
    source: "Matias · PNAS, 2019",
    url: "https://doi.org/10.1073/pnas.1813486116",
  },
  {
    title: "Give readers something to take away.",
    text: "In a study of New York Times articles, surprise and practical value were linked to sharing. Try including the fix someone else could use, or what changed your mind.",
    source: "Berger & Milkman · What Makes Online Content Viral?, 2012",
    url: "https://jonahberger.com/wp-content/uploads/2013/02/ViralityB.pdf",
  },
  {
    title: "Choose your own pace.",
    text: "Self-determination theory highlights autonomy, competence, and connection. Choose the moment that feels meaningful, name what you learned, and ask a question you actually want answered.",
    source: "Ryan & Deci · American Psychologist, 2000",
    url: "https://selfdeterminationtheory.org/SDT/documents/2000_RyanDeci_SDT.pdf",
  },
  {
    title: "Link the next update to a cue.",
    text: "Research on if–then planning suggests a specific cue helps people follow through. Try “When we finish the next demo, I’ll write one sentence about what changed.”",
    source: "Gollwitzer & Sheeran · Implementation Intentions",
    url: "https://www.cancercontrol.cancer.gov/sites/default/files/2020-06/goal_intent_attain.pdf",
  },
];

export default function Guide({
  showResearch,
  learn,
  start,
}: {
  showResearch: boolean;
  learn: () => void;
  start: () => void;
}) {
  return (
    <>
      <div className="pixel-label">PostQuest guide</div>
      <h2 id="dialog-heading">
        {showResearch ? "The research" : "How it works"}
      </h2>
      {showResearch ? (
        <>
          <p className="muted mt-3">
            Seven ideas behind PostQuest. These sources inform the design; they don’t predict how
            any one post will perform.
          </p>
          <a className="text-button mt-4" href="/postquest-research.md" download>
            <Download size={17} /> Download research brief (.md)
          </a>
          {research.map((study) => (
            <article className="research-note" key={study.title}>
              <h3>{study.title}</h3>
              <p className="muted mt-1">{study.text}</p>
              <a href={study.url} target="_blank" rel="noopener noreferrer">
                {study.source} <ArrowUpRight size={15} className="inline" />
              </a>
            </article>
          ))}
        </>
      ) : (
        <>
          {leagueSteps.map(([image, label, text]) => (
            <div className="flex items-start gap-5 mt-6" key={image}>
              <PromptSketch id={image} />
              <div>
                <h3>{label}</h3>
                <p className="muted mt-1">{text}</p>
              </div>
            </div>
          ))}
          <p className="muted text-sm mt-5">
            Drafts and cards are saved in this browser. Optional Sarvam tools send the selected voice note, screenshot or text for processing. Review suggestions before applying them. Publishing a card link is up to you.
          </p>
          <button className="text-button mt-7" onClick={learn}>
            <BookOpenText size={18} /> Read the research
          </button>
        </>
      )}
      <button className="primary mt-7 w-full" onClick={start}>
        Open a pack{" "}
        <ArrowRight size={19} />
      </button>
    </>
  );
}
