import { useEffect, useMemo, useState } from "react";
import type { Level } from "../../src/obfuscate/index";
import { buildView, bytes, diffLines, passesOf, type Mode } from "./model";
import "./styles.css";

const files = import.meta.glob("../../samples/*.js", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;
const samples = Object.fromEntries(Object.entries(files).map(([path, code]) => [path.split("/").pop()!, code]));

export function App() {
  const names = Object.keys(samples).sort();
  const [name, setName] = useState(names[0]);
  const [mode, setMode] = useState<Mode>("obfuscate");
  const [level, setLevel] = useState<Level>(3);
  const [seed, setSeed] = useState(1);
  const [step, setStep] = useState(1);
  const [disabled, setDisabled] = useState<string[]>([]);

  const view = useMemo(() => buildView(samples[name], mode, level, seed, disabled), [name, mode, level, seed, disabled]);
  const base = Math.max(bytes(view.steps[0]?.code ?? ""), 1);
  const last = view.steps.length - 1;

  // a new sample / direction / level means a different list of steps
  useEffect(() => setStep(1), [name, mode, level, disabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "SELECT") return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, last));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);
  const at = Math.min(step, Math.max(last, 0));
  const before = view.steps[at - 1]?.code ?? "";
  const after = view.steps[at]?.code ?? "";

  return (
    <main>
      <header>
        <h1>js-obfuscator-lab</h1>
        <label>
          sample
          <select value={name} onChange={(e) => setName(e.target.value)}>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          direction
          <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
            <option value="obfuscate">obfuscate</option>
            <option value="deobfuscate">deobfuscate (of the same sample)</option>
          </select>
        </label>
        <label>
          level
          <select value={level} onChange={(e) => setLevel(Number(e.target.value) as Level)}>
            <option value={1}>1</option>
            <option value={2}>2</option>
            <option value={3}>3</option>
          </select>
        </label>
        <label>
          seed
          <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 1)} />
        </label>
      </header>

      <fieldset className="toggles">
        <legend>passes</legend>
        {passesOf(level).map((p) => (
          <label key={p} className="check">
            <input
              type="checkbox"
              checked={!disabled.includes(p)}
              onChange={() => setDisabled((d) => (d.includes(p) ? d.filter((x) => x !== p) : [...d, p]))}
            />
            {p}
          </label>
        ))}
      </fieldset>

      {view.error && <p className="error">{view.error}</p>}

      <ol className="steps">
        {view.steps.slice(1).map((s, i) => (
          <li key={s.pass}>
            <button className={i + 1 === at ? "on" : ""} onClick={() => setStep(i + 1)}>
              {s.pass} <small>{(bytes(s.code) / base).toFixed(2)}x</small>
            </button>
          </li>
        ))}
      </ol>

      <section className="panes">
        <div>
          <h2>
            before <small>{bytes(before)} bytes</small>
          </h2>
          <pre>{before}</pre>
        </div>
        <div>
          <h2>
            after {view.steps[at]?.pass} <small>{bytes(after)} bytes</small>
          </h2>
          <pre>
            {diffLines(before, after).map((l, i) => (
              <span key={i} className={l.added ? "added" : ""}>
                {l.text + "\n"}
              </span>
            ))}
          </pre>
        </div>
      </section>
    </main>
  );
}
