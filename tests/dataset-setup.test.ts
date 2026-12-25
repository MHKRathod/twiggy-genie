import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getDatasetStagingPrefix } from "../scripts/dataset-staging.mjs";

describe("dataset setup staging", () => {
  it("creates staging beside the destination for same-filesystem finalization", () => {
    const destination = resolve("/opt/render/project/src/twiggy_genie_v1");
    const stagingPrefix = getDatasetStagingPrefix(destination);

    expect(dirname(stagingPrefix)).toBe(dirname(destination));
    expect(stagingPrefix).toContain(".twiggy-genie-dataset-");
  });
});
