/**
 * The player guides (docs/guides/*.md), bundled as text. Each one is its
 * own small chunk, loaded when a guide is opened (and cached for offline
 * use with the rest of the app).
 */
const files = import.meta.glob<string>("../../docs/guides/*.md", { query: "?raw", import: "default" });

/** The index of all guides. */
export const GUIDE_INDEX = "README";

const pathOf = (name: string) => `../../docs/guides/${name}.md`;

export const hasGuide = (name: string) => pathOf(name) in files;

export async function loadGuide(name: string): Promise<string> {
  const load = files[pathOf(name)];
  if (!load) throw new Error(`No guide called ${name}`);
  return load();
}
