import { useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Copilot() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Ask me things like \"why did my sales decrease?\", \"which products should I reorder?\", \"what's my slowest product?\", \"which category is growing fastest?\", or \"how can I improve profit?\" — I'll answer from this business's real sales and inventory data.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sim, setSim] = useState({ product: "", newPrice: "" });
  const [simResult, setSimResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const question = input;
    setMessages((m) => [...m, { role: "user", text: question }]);
    setInput("");
    setBusy(true);
    try {
      const { data } = await api.post("/ai/copilot", { question });
      setMessages((m) => [...m, { role: "assistant", text: data.reply }]);
    } finally {
      setBusy(false);
    }
  };

  const runSim = async (e) => {
    e.preventDefault();
    const { data } = await api.post("/ai/simulate", sim);
    setSimResult(data);
  };

  return (
    <Layout title="AI Copilot">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Business Copilot</h1>
          <p className="page-sub">Ask questions in plain language, or run a what-if scenario. Answers are grounded in this business's real data using rule-based routing and statistical estimates — not a general LLM.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="panel" style={{ display: "flex", flexDirection: "column", height: 460 }}>
          <div className="panel-header">
            <h3>Ask the copilot</h3>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 18 }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  marginBottom: 14,
                  textAlign: m.role === "user" ? "right" : "left",
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    maxWidth: "85%",
                    padding: "9px 13px",
                    borderRadius: 10,
                    fontSize: 13.5,
                    background: m.role === "user" ? "var(--navy)" : "var(--paper)",
                    color: m.role === "user" ? "#fff" : "var(--ink)",
                    border: m.role === "user" ? "none" : "1px solid var(--line)",
                  }}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {busy && <div className="field-hint">Thinking...</div>}
          </div>
          <form onSubmit={send} style={{ display: "flex", gap: 8, padding: 14, borderTop: "1px solid var(--line)" }}>
            <input
              style={{ flex: 1, padding: "9px 12px", border: "1px solid var(--line-strong)", borderRadius: 6 }}
              placeholder="Why did my sales decrease?"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={busy}>
              Send
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h3>What-if simulator</h3>
          </div>
          <div className="panel-body">
            <form onSubmit={runSim}>
              <div className="field">
                <label>Product</label>
                <input
                  required
                  placeholder="e.g. Milk 1L"
                  value={sim.product}
                  onChange={(e) => setSim({ ...sim, product: e.target.value })}
                />
              </div>
              <div className="field">
                <label>New price</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={sim.newPrice}
                  onChange={(e) => setSim({ ...sim, newPrice: e.target.value })}
                />
              </div>
              <button className="btn btn-secondary btn-block" type="submit">
                Run simulation
              </button>
            </form>

            {simResult && (
              <div style={{ marginTop: 18 }}>
                <p className="field-hint" style={{ marginBottom: 10 }}>{simResult.note}</p>
                <table className="data-table">
                  <tbody>
                    <tr>
                      <td>Current price</td>
                      <td className="num">{simResult.currentPrice}</td>
                    </tr>
                    <tr>
                      <td>New price</td>
                      <td className="num">
                        {simResult.newPrice} ({simResult.priceChangePct > 0 ? "+" : ""}
                        {simResult.priceChangePct}%)
                      </td>
                    </tr>
                    <tr>
                      <td>Expected 30-day demand</td>
                      <td className="num">{simResult.expectedDemand}</td>
                    </tr>
                    <tr>
                      <td>Expected revenue</td>
                      <td className="num">{simResult.expectedRevenue}</td>
                    </tr>
                    <tr>
                      <td>Expected profit</td>
                      <td className="num">{simResult.expectedProfit}</td>
                    </tr>
                    <tr>
                      <td>Risk</td>
                      <td className="num">
                        <span
                          className={
                            "pill " +
                            (simResult.risk === "HIGH" ? "pill-brick" : simResult.risk === "MEDIUM" ? "pill-amber" : "pill-emerald")
                          }
                        >
                          {simResult.risk}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
