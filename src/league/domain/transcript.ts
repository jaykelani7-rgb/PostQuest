/** The voice stream can expand the last utterance as more speech arrives. */
export function appendTranscript(text: string, role: string, content: string) {
  const value = content.trim();
  if (!value) return text;
  const line = (role === "user" ? "Builder: " : "Packmaster: ") + value;
  const start = text.lastIndexOf("\n") + 1;
  const previous = text.slice(start);
  if (line === previous) return text;
  const expands = previous && line.startsWith(previous) && /\s/u.test(line[previous.length]);
  const prefix = expands ? text.slice(0, start) : text ? text + "\n" : "";
  return (prefix + line).slice(0, 2900);
}
