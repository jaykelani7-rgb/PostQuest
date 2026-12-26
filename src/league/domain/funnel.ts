/** Anonymous steps counted for the organizer view. None of them carry what people write. */
export const funnelSteps = [
  { value: "pack_opened", label: "Opened a pack" },
  { value: "pack_ripped", label: "Ripped a pack" },
  { value: "post_copied", label: "Copied post text" },
  { value: "card_downloaded", label: "Started image download" },
  { value: "card_shared", label: "Used the share sheet" },
  { value: "x_opened", label: "Opened X composer" },
  { value: "linkedin_opened", label: "Opened LinkedIn share" },
  { value: "link_created", label: "Created a card link" },
  { value: "season_unlocked", label: "Completed the set" },
] as const;

export type FunnelStep = (typeof funnelSteps)[number]["value"];
export const funnelStepIds = funnelSteps.map((step) => step.value) as FunnelStep[];

type EventRow = { visitor: string; step: FunnelStep; quest?: string | null };

// Feed events in chronological order. Follow the same browser and pack across
// steps, even when a visitor switches packs or comes back on another day.
export function createFunnel() {
  const totals = new Map(funnelSteps.map(({ value }) => [value, { events: 0, visitors: new Set<string>() }]));
  const opened = new Set<string>();
  const ripped = new Set<string>();
  const stages = [new Set<string>(), new Set<string>(), new Set<string>()];
  return {
    record({ visitor, step, quest }: EventRow) {
      const total = totals.get(step);
      if (!total) return;
      total.events++;
      total.visitors.add(visitor);
      if (!quest) return;
      const key = visitor + "/" + quest;
      if (step === "pack_opened") {
        opened.add(key);
        stages[0].add(visitor);
      } else if (step === "pack_ripped" && opened.has(key)) {
        ripped.add(key);
        stages[1].add(visitor);
      } else if (
        ripped.has(key) &&
        ["post_copied", "card_downloaded", "card_shared", "link_created"].includes(step)
      ) {
        stages[2].add(visitor);
      }
    },
    summary() {
      return {
        stages: stages.map((stage) => stage.size),
        steps: funnelSteps.map(({ value, label }) => {
          const total = totals.get(value)!;
          return { value, label, events: total.events, browsers: total.visitors.size };
        }),
      };
    },
  };
}
