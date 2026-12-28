import { headers } from "next/headers";
import Link from "next/link";
import { PageHeader, PageFooter } from "@/league/components/chrome";
import { createFunnel } from "@/league/domain/funnel";
import { getPayloadClient } from "@/lib/payload";

export const metadata = { title: "Organizer · PostQuest", robots: { index: false, follow: false } };

async function insights() {
  const requestHeaders = await headers();
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: requestHeaders });
  if (user?.collection !== "admins") return "login";
  const funnel = createFunnel();
  for (let page = 1; ; page++) {
    const result = await payload.find({
      collection: "funnel-events",
      overrideAccess: false,
      user,
      select: { visitor: true, quest: true, step: true },
      sort: ["createdAt", "id"],
      depth: 0,
      limit: 500,
      page,
    });
    result.docs.forEach(funnel.record);
    if (!result.hasNextPage) break;
  }
  return funnel.summary();
}

export default async function OrganizerPage() {
  const stats = await insights();
  return (
    <>
      <PageHeader />
      <main className="league-bounds min-h-[80vh] max-w-5xl py-16">
        <span className="dymo small">Organizer · Private</span>
        <h1 className="page-title">Pack activity</h1>
        {stats === "login" ? (
          <Link className="tomato" href="/admin" prefetch={false}>
            Sign in to Payload Admin
          </Link>
        ) : (
          <>
            <p className="max-w-2xl text-lg">
              Each browser counts once per stage across all recorded activity. A browser must finish the steps
              in order on the same pack. Clearing browser storage starts a new count.
            </p>
            <ol className="my-10 grid gap-5">
              {[
                "Opened a pack",
                "Ripped that pack",
                "Copied, downloaded, used share sheet or created a link",
              ].map((label, i) => (
                <li key={label}>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                    <span>{label}</span>
                    <span>
                      {stats.stages[i]}{" "}
                      {i > 0 && (
                        <small className="font-normal">
                          ({stats.stages[i - 1] - stats.stages[i]} dropped off)
                        </small>
                      )}
                    </span>
                  </div>
                  <div className="mt-2 h-5 overflow-hidden rounded-md border-2">
                    <div
                      className="h-full bg-[var(--cobalt)]"
                      style={{ width: `${(100 * stats.stages[i]) / (stats.stages[0] || 1)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
            <h2 className="text-3xl font-extrabold">All actions</h2>
            <p className="my-4 max-w-2xl">
              Share-sheet counts reflect successful handoffs. Opening a composer, copying text or starting a
              download doesn’t confirm that a post went live. These client events are estimates.
            </p>
            <table className="w-full text-right">
              <thead>
                <tr>
                  <th className="text-left">Action</th>
                  <th>Browsers</th>
                  <th>Events</th>
                </tr>
              </thead>
              <tbody>
                {stats.steps.map((row) => (
                  <tr className="border-t border-black/20" key={row.value}>
                    <th scope="row" className="py-3 text-left font-medium">
                      {row.label}
                    </th>
                    <td>{row.browsers}</td>
                    <td>{row.events}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Link href="/admin/globals/season" className="text-link">
              Edit pack schedule
            </Link>
          </>
        )}
      </main>
      <PageFooter />
    </>
  );
}
