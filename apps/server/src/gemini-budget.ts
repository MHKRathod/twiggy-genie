import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";

type BudgetState = { attempts: number; lastAttemptAt: number; updatedAt: string };

const sleep = (milliseconds: number) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function configuredNumber(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readState(path: string): BudgetState {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as BudgetState;
  } catch {
    return { attempts: 0, lastAttemptAt: 0, updatedAt: new Date(0).toISOString() };
  }
}

async function withFileLock<T>(path: string, action: () => T | Promise<T>): Promise<T> {
  const lockPath = `${path}.lock`;
  const staleAfter = 120_000;
  while (true) {
    try {
      mkdirSync(lockPath);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      try {
        const age = Date.now() - statSync(lockPath).mtimeMs;
        if (age > staleAfter) rmSync(lockPath, { recursive: true, force: true });
      } catch {
        // Another evaluator may be completing its lock operation.
      }
      await sleep(100);
    }
  }
  try {
    return await action();
  } finally {
    rmSync(lockPath, { recursive: true, force: true });
  }
}

export async function reserveGeminiRequest(retryAfterMs = 0) {
  const budgetPath = process.env.GEMINI_EVAL_BUDGET_FILE;
  if (!budgetPath) return;
  const minimumInterval = configuredNumber("GEMINI_MIN_REQUEST_INTERVAL_MS", 0);
  const maximumAttempts = configuredNumber("GEMINI_EVAL_MAX_REQUESTS", 250);
  while (true) {
    let waitFor = 0;
    let exhausted = false;
    await withFileLock(budgetPath, () => {
      const state = readState(budgetPath);
      if (state.attempts >= maximumAttempts) {
        exhausted = true;
        return;
      }
      waitFor = Math.max(0, minimumInterval - (Date.now() - state.lastAttemptAt), retryAfterMs);
    });
    if (exhausted) throw new Error("GEMINI_EVAL_BUDGET_EXHAUSTED");
    if (waitFor) {
      await sleep(waitFor);
      retryAfterMs = 0;
      continue;
    }
    await withFileLock(budgetPath, () => {
      const state = readState(budgetPath);
      if (state.attempts >= maximumAttempts) throw new Error("GEMINI_EVAL_BUDGET_EXHAUSTED");
      const now = Date.now();
      writeFileSync(
        budgetPath,
        JSON.stringify({ attempts: state.attempts + 1, lastAttemptAt: now, updatedAt: new Date(now).toISOString() }, null, 2),
      );
    });
    return;
  }
}
