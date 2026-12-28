import type { Challenge } from "../domain/playtest";

export type SavedTest = { slug: string; task: string; fix: boolean };
const shelf = "postquest:playtests";
function random() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
}
function identity(key: string) {
  const found = localStorage.getItem(key);
  if (found && /^[a-f0-9]{64}$/.test(found)) return found;
  const value = random();
  localStorage.setItem(key, value);
  return value;
}
export function identities(slug: string) {
  return {
    owner: localStorage.getItem("postquest:creator") || "",
    visitor: identity("postquest:tester:" + slug),
  };
}
export function addTest(form: FormData, test: Challenge) {
  form.set("owner", identity("postquest:creator"));
  form.set("challenge", JSON.stringify(test));
}
export function savedTests(): SavedTest[] {
  try {
    const rows = JSON.parse(localStorage.getItem(shelf) || "[]");
    return rows.filter((row: SavedTest) => typeof row.task === "string" && /^[a-z0-9-]+$/.test(row.slug));
  } catch {
    return [];
  }
}
export function rememberTest(row: SavedTest) {
  try {
    localStorage.setItem(
      shelf,
      JSON.stringify([row, ...savedTests().filter((item) => item.slug !== row.slug)]),
    );
    window.dispatchEvent(new Event("playtests-changed"));
    return true;
  } catch {
    return false;
  }
}
