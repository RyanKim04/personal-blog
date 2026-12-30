"use client";

import { useEffect, useId, useRef, useState } from "react";

// Runs Python in the reader's browser with Pyodide. Nothing downloads until Run is pressed;
// the code runs in a worker so the page stays responsive and Stop always works.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";

// matplotlib: draw in the blog's colors, and make plt.show() replace the chart on the page,
// so calling it in a loop animates.
const PLOT_SETUP = `
import os
os.environ["MPLBACKEND"] = "agg"
import base64, io, warnings
import matplotlib
import matplotlib.pyplot as plt
from cycler import cycler
from _page import draw
matplotlib.rcParams.update({
    "figure.figsize": (6.4, 3.8), "figure.dpi": 200, "figure.constrained_layout.use": True,
    "figure.facecolor": "#ffffff", "axes.facecolor": "#ffffff",
    "axes.prop_cycle": cycler(color=["#dc9a45", "#2f6b4f", "#6b665c"]),
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.edgecolor": "#d6d0c4", "axes.labelcolor": "#5c5850",
    "xtick.color": "#6b665c", "ytick.color": "#6b665c",
    "axes.grid": True, "axes.axisbelow": True, "grid.color": "#efebe4",
    "lines.linewidth": 2.2, "legend.frameon": False, "font.size": 10,
})
def _show(*args, **kwargs):
    buffer = io.BytesIO()
    with warnings.catch_warnings():
        # matplotlib triggers its own deprecation warnings while saving
        warnings.simplefilter("ignore", matplotlib.MatplotlibDeprecationWarning)
        plt.savefig(buffer, format="png")
    draw(base64.b64encode(buffer.getvalue()).decode())
plt.close("all")
plt.show = _show
`;

const WORKER = `
const PLOT_SETUP = ${JSON.stringify(PLOT_SETUP)};
import { loadPyodide } from "${PYODIDE}pyodide.mjs";
const ready = loadPyodide({ indexURL: "${PYODIDE}" });
self.onmessage = async ({ data }) => {
  try {
    const py = await ready;
    const print = (text) => postMessage({ type: "out", text });
    py.setStdout({ batched: print });
    py.setStderr({ batched: print });
    await py.loadPackagesFromImports(data, { messageCallback() {} });
    if (/\\bmatplotlib\\b/.test(data)) {
      py.registerJsModule("_page", { draw: (png) => postMessage({ type: "plot", png }) });
      await py.runPythonAsync(PLOT_SETUP);
    }
    postMessage({ type: "running" });
    const globals = py.toPy({ __name__: "__main__" });
    await py.runPythonAsync(data, { globals });
    postMessage({ type: "done" });
  } catch (e) {
    postMessage({ type: "error", text: String(e.message ?? e) });
  }
};`;

type Status = "idle" | "loading" | "running" | "done" | "error";

export function RunPython({ src, srcName = "code.py" }: { src: string; srcName?: string }) {
  const original = src.trimEnd();
  const [code, setCode] = useState(original);
  const [status, setStatus] = useState<Status>("idle");
  const [output, setOutput] = useState("");
  const [plot, setPlot] = useState("");
  const worker = useRef<Worker | null>(null);
  const id = useId();
  const busy = status === "loading" || status === "running";

  function stop() {
    worker.current?.terminate();
    worker.current = null;
  }
  useEffect(() => stop, []);

  function fail(text: string) {
    stop();
    setOutput((o) => o + text);
    setStatus("error");
  }

  function run() {
    setOutput("");
    setPlot("");
    setStatus("loading");
    if (!worker.current) {
      const url = URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" }));
      worker.current = new Worker(url, { type: "module" });
    }
    const w = worker.current;
    w.onmessage = ({ data }) => {
      if (data.type === "out") setOutput((o) => `${o}${data.text}\n`);
      else if (data.type === "plot") setPlot(data.png);
      else {
        if (data.type === "error") setOutput((o) => o + data.text);
        setStatus(data.type);
      }
    };
    w.onerror = () => fail("Python couldn't load. Check your connection and try again.");
    w.postMessage(code);
  }

  return (
    <div className="nb-card run-py">
      <div className="nb-header">
        <label htmlFor={id}>{srcName}</label>
        <span className="run-py-actions">
          {code !== original && !busy && <button type="button" onClick={() => setCode(original)}>Reset</button>}
          {busy ? (
            <button type="button" onClick={() => { stop(); setStatus("idle"); }}>Stop</button>
          ) : (
            <button type="button" className="run-py-run" onClick={run}>Run</button>
          )}
        </span>
      </div>
      {/* Output sits above the code so it is in view when Run is pressed. */}
      <div role="status" className="run-py-output" hidden={status === "idle" && !output && !plot}>
        {/* A data URL from the worker; next/image has nothing to optimize. */}
        {plot && <img src={`data:image/png;base64,${plot}`} width={1280} height={760} alt="Chart drawn by the code above" />}
        {output && <pre className="nb-text">{output}</pre>}
        {status === "loading" && <span>Loading Python. The first run takes a few seconds.</span>}
        {status === "running" && !plot && <span>Running</span>}
      </div>
      <textarea
        id={id}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        rows={code.split("\n").length}
        wrap="off"
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
      />
    </div>
  );
}
