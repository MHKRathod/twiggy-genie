import { dirname, join, resolve } from "node:path";

/**
 * Return a temporary-directory prefix on the same filesystem as DATASET_DIR.
 * The caller creates the final directory with fs.mkdtemp(prefix).
 */
export function getDatasetStagingPrefix(datasetDir) {
  return join(dirname(resolve(datasetDir)), ".twiggy-genie-dataset-");
}
