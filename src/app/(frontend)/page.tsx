import { connection } from "next/server";
import League from "@/league/components/League";
import { getSeason } from "@/league/server/data";

export default async function HomePage() {
  // Read the deployed database at request time, even when the image was built elsewhere.
  await connection();
  const season = await getSeason();
  return <League season={season} renderedAt={Date.now()} />;
}
