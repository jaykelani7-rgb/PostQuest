import twitterText from "twitter-text";
import { eventTags, tags } from "./tags.mjs";

const tokens = eventTags.split(" ");
const tagPattern = (tag: string) => new RegExp("(?<![\\p{L}\\p{N}_])" + tag + "(?![\\p{L}\\p{N}_])", "iu");
export const missingTags = (text: string) => tokens.filter((tag) => !tagPattern(tag).test(text));

export function eventCaption(text: string, enabled: boolean, previous?: string): string {
  if (!enabled) {
    if (previous !== undefined && eventCaption(previous, true) === text) return previous;
    // Leave manually written mentions in the body intact when switching off.
    const added = missingTags(previous ?? "").join(" ");
    return added && (text === added || text.endsWith("\n\n" + added))
      ? text.slice(0, -added.length).trimEnd()
      : text;
  }
  const base = text.endsWith(tags) ? text.slice(0, -tags.length).trimEnd() : text;
  const missing = missingTags(base);
  return missing.length ? [base, missing.join(" ")].filter(Boolean).join("\n\n") : base;
}

export function xCount(text: string, url: string) {
  return twitterText.parseTweet([text, url].filter(Boolean).join(" ")).weightedLength;
}

export function validLink(value: string, repo = false) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !!url.hostname &&
      (!repo || (url.hostname === "github.com" && /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)))
    );
  } catch {
    return false;
  }
}
