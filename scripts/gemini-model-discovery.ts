const apiKey = process.env.LLM_API_KEY;
const baseUrl = process.env.LLM_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta";

if (!apiKey || apiKey.startsWith("PASTE_") || apiKey.startsWith("replace-with")) {
  console.log("GEMINI_MODEL_DISCOVERY=NOT_CONFIGURED");
  process.exit(0);
}

const response = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
  headers: { "x-goog-api-key": apiKey },
  signal: AbortSignal.timeout(15000),
});
if (!response.ok) {
  console.log("GEMINI_MODEL_DISCOVERY=FAILED");
  console.log(`HTTP_STATUS=${response.status}`);
  process.exitCode = 1;
} else {
  const body = (await response.json()) as { models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
  const models = (body.models ?? [])
    .filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
    .map((model) => model.name?.replace(/^models\//, ""))
    .filter(Boolean);
  console.log("GEMINI_MODEL_DISCOVERY=PASS");
  console.log(`GENERATE_CONTENT_MODELS=${models.length}`);
  console.log(`MODELS=${models.join(",")}`);
}
