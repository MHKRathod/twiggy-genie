import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const destination = resolve(process.argv[2] ?? "");
if (!process.argv[2]) {
  console.error("Usage: node scripts/prepare-public-release.mjs <new-empty-directory>");
  process.exit(2);
}

const excluded = [
  /^twiggy_genie_v1(?:\/|$)/,
  /^evaluation-results(?:\/|$)/,
  /^\.env(?:\.|$)/,
  /^\.vscode(?:\/|$)/,
  /^dist(?:\/|$)/,
  /^coverage(?:\/|$)/,
];
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const selected = tracked.filter((file) => !excluded.some((pattern) => pattern.test(file)));

const marker = join(destination, ".twiggy-genie-public-release");
try {
  await readFile(marker, "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  await mkdir(destination, { recursive: true });
}

for (const file of selected) {
  const target = join(destination, file);
  await mkdir(dirname(target), { recursive: true });
  const contents = await readFile(file);
  await writeFile(target, contents, { flag: "wx" });
}

await writeFile(
  marker,
  `Generated from the local Twiggy Genie source at ${new Date().toISOString()}\nExcluded: twiggy_genie_v1/, evaluation-results/, .env files, .vscode/, dist/, coverage/.\n`,
  { flag: "wx" },
);
await writeFile(
  join(destination, "PUBLICATION_DATASET_POLICY.md"),
  `# Public release dataset policy\n\nThe supplied India AI Open dataset is intentionally excluded from this repository because its public redistribution permission has not been established.\n\nAt build time, run:\n\n\`\`\`text\nnpm run dataset:setup\n\`\`\`\n\nThe command downloads the organizer-provided archive, verifies its pinned SHA-256, rejects unsafe archive paths, and validates 120 restaurants, 3,000 dishes, 40 intents, unique IDs and restaurant references before installation. The archive URL and checksum are defined in \`scripts/setup-dataset.mjs\`.\n`,
  { flag: "wx" },
);
console.log(`Prepared ${selected.length} tracked files in ${destination}`);
console.log("Excluded dataset, evaluation artifacts, environment files, local editor settings and generated output.");
