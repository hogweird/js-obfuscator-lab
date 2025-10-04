import vm from "node:vm";

export interface RunResult {
  logs: string[];
  error?: string;
}

// Runs one of the lab's own sample programs and records what it prints.
// node:vm is NOT a security boundary - never feed this code you did not write
// or ship with the repo. It only exists so tests can compare behaviour.
export function runSample(code: string, timeoutMs = 2000): RunResult {
  const logs: string[] = [];
  const fmt = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));
  const sandbox = {
    console: { log: (...args: unknown[]) => logs.push(args.map(fmt).join(" ")) },
  };
  try {
    vm.runInNewContext(code, sandbox, { timeout: timeoutMs });
    return { logs };
  } catch (e) {
    return { logs, error: String(e) };
  }
}
