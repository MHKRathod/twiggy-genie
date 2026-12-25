import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { dirname, join, normalize, relative, resolve, sep } from "node:path";
import { inflateRawSync } from "node:zlib";
import { getDatasetStagingPrefix } from "./dataset-staging.mjs";

const DATASET_URL = process.env.DATASET_URL ?? "https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip";
const EXPECTED_SHA256 = process.env.DATASET_SHA256 ?? "c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f";
const DATASET_DIR = resolve(process.env.DATASET_DIR ?? "twiggy_genie_v1");
const REQUIRED_FILES = new Set([
  "twiggy_genie_v1/restaurants.json",
  "twiggy_genie_v1/dishes.json",
  "twiggy_genie_v1/intents.json",
  "twiggy_genie_v1/restaurants.csv",
  "twiggy_genie_v1/dishes.csv",
  "twiggy_genie_v1/README.md",
]);

function fail(message) {
  throw new Error(`[dataset-setup] ${message}`);
}

async function validateDataset(base) {
  const readJson = async (name) => JSON.parse(await readFile(join(base, name), "utf8"));
  const restaurants = await readJson("restaurants.json");
  const dishes = await readJson("dishes.json");
  const intents = await readJson("intents.json");

  if (restaurants.length !== 120 || dishes.length !== 3000 || intents.length !== 40)
    fail(`count mismatch: restaurants=${restaurants.length}, dishes=${dishes.length}, intents=${intents.length}`);

  const restaurantIds = new Set(restaurants.map((restaurant) => restaurant.id));
  if (restaurantIds.size !== restaurants.length) fail("duplicate restaurant IDs detected");
  const dishIds = new Set(dishes.map((dish) => dish.id));
  if (dishIds.size !== dishes.length) fail("duplicate dish IDs detected");
  for (const dish of dishes) if (!restaurantIds.has(dish.restaurant_id)) fail(`orphan dish: ${dish.id}`);

  return { restaurants: restaurants.length, dishes: dishes.length, intents: intents.length };
}

function readUInt32(buffer, offset) {
  return buffer.readUInt32LE(offset);
}

function safeArchiveName(name) {
  const normalized = normalize(name).replaceAll("\\", "/");
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:\//.test(normalized)) fail(`unsafe archive path: ${name}`);
  if (normalized.split("/").includes("..")) fail(`unsafe archive path: ${name}`);
  if (!normalized.startsWith("twiggy_genie_v1/")) fail(`unexpected archive root: ${name}`);
  return normalized;
}

function parseZip(buffer) {
  const eocd = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const eocdOffset = buffer.lastIndexOf(eocd);
  if (eocdOffset < 0) fail("ZIP end-of-central-directory record not found");
  const count = buffer.readUInt16LE(eocdOffset + 10);
  const centralSize = readUInt32(buffer, eocdOffset + 12);
  const centralOffset = readUInt32(buffer, eocdOffset + 16);
  const entries = [];
  let offset = centralOffset;
  for (let index = 0; index < count; index += 1) {
    if (readUInt32(buffer, offset) !== 0x02014b50) fail("invalid ZIP central-directory entry");
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = readUInt32(buffer, offset + 20);
    const uncompressedSize = readUInt32(buffer, offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localOffset = readUInt32(buffer, offset + 42);
    const name = safeArchiveName(buffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8"));
    entries.push({ name, method, compressedSize, uncompressedSize, localOffset });
    offset += 46 + nameLength + extraLength + commentLength;
  }
  if (offset !== centralOffset + centralSize) fail("ZIP central-directory size mismatch");
  return entries;
}

function extractEntry(buffer, entry) {
  if (readUInt32(buffer, entry.localOffset) !== 0x04034b50) fail(`invalid local ZIP entry: ${entry.name}`);
  const nameLength = buffer.readUInt16LE(entry.localOffset + 26);
  const extraLength = buffer.readUInt16LE(entry.localOffset + 28);
  const start = entry.localOffset + 30 + nameLength + extraLength;
  const compressed = buffer.subarray(start, start + entry.compressedSize);
  let contents;
  if (entry.method === 0) contents = compressed;
  else if (entry.method === 8) contents = inflateRawSync(compressed);
  else fail(`unsupported ZIP compression method ${entry.method} for ${entry.name}`);
  if (contents.length !== entry.uncompressedSize) fail(`size mismatch for ${entry.name}`);
  return contents;
}

async function main() {
  try {
    try {
      const existing = await stat(DATASET_DIR);
      if (existing.isDirectory()) {
        const counts = await validateDataset(DATASET_DIR);
        console.log(
          `[dataset-setup] existing dataset is valid (${counts.restaurants} restaurants, ${counts.dishes} dishes, ${counts.intents} intents)`,
        );
        return;
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }

    console.log(`[dataset-setup] downloading organizer archive from ${DATASET_URL}`);
    const response = await fetch(DATASET_URL);
    if (!response.ok) fail(`download failed with HTTP ${response.status}`);
    const archive = Buffer.from(await response.arrayBuffer());
    const actualSha256 = createHash("sha256").update(archive).digest("hex");
    if (actualSha256 !== EXPECTED_SHA256.toLowerCase()) fail(`SHA-256 mismatch: ${actualSha256}`);

    const entries = parseZip(archive);
    const names = new Set(entries.map((entry) => entry.name));
    for (const required of REQUIRED_FILES) if (!names.has(required)) fail(`missing archive file: ${required}`);
    if (names.size !== REQUIRED_FILES.size) fail(`unexpected archive file count: ${names.size}`);

    await mkdir(dirname(DATASET_DIR), { recursive: true });
    // Keep the staging directory beside DATASET_DIR so the final rename is
    // same-filesystem on platforms such as Render, where /tmp is separate.
    const staging = await mkdtemp(getDatasetStagingPrefix(DATASET_DIR));
    try {
      for (const entry of entries) {
        const output = join(staging, entry.name);
        const outputRelative = relative(staging, output);
        if (outputRelative.startsWith(".." + sep) || outputRelative === "..") fail(`unsafe extraction target: ${entry.name}`);
        await mkdir(dirname(output), { recursive: true });
        await writeFile(output, extractEntry(archive, entry), { flag: "wx" });
      }
      const extractedRoot = join(staging, "twiggy_genie_v1");
      const counts = await validateDataset(extractedRoot);
      await rename(extractedRoot, DATASET_DIR);
      console.log(
        `[dataset-setup] installed verified dataset (${counts.restaurants} restaurants, ${counts.dishes} dishes, ${counts.intents} intents)`,
      );
    } finally {
      await rm(staging, { recursive: true, force: true });
    }
  } catch (error) {
    console.error(`[dataset-setup] ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();
