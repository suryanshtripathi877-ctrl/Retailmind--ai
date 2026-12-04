import { useRef, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Import() {
  const [kind, setKind] = useState("products");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const inputRef = useRef();

  const handleFile = (f) => {
    setFile(f);
    setPreview(null);
    setResult(null);
    setError("");
  };

  const runPreview = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const { data } = await api.post("/import/preview", fd);
      setPreview(data);
      setMapping(data.suggestedMapping);
    } catch (err) {
      setError(err.response?.data?.message || "Couldn't read that file.");
    } finally {
      setBusy(false);
    }
  };

  const commit = async () => {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      fd.append("mapping", JSON.stringify(mapping));
      const { data } = await api.post("/import/commit", fd);
      setResult(data);
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError(err.response?.data?.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <Layout title="Import Data">
      <div className="page-header">
        <div>
          <h1 className="page-title">Import data</h1>
          <p className="page-sub">
            Bring in products or sales from a CSV or Excel file. We'll try to map your columns
            automatically — confirm or adjust before anything is saved.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      {result && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <div className="panel-body">
            <span className="pill pill-emerald">Import complete</span>
            <p style={{ marginTop: 10 }}>
              Created {result.created} of {result.total} rows.{" "}
              {result.skipped > 0 && `${result.skipped} rows were skipped (missing or unmatched data).`}
            </p>
            <button className="btn btn-secondary" onClick={reset} style={{ marginTop: 10 }}>
              Import another file
            </button>
          </div>
        </div>
      )}

      {!preview && !result && (
        <div className="panel">
          <div className="panel-body">
            <div className="field" style={{ maxWidth: 260 }}>
              <label>What are you importing?</label>
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="products">Products</option>
                <option value="sales">Sales</option>
              </select>
            </div>

            <label className="dropzone" htmlFor="import-file">
              {file ? (
                <strong>{file.name}</strong>
              ) : (
                <>
                  Click to choose a <strong>.csv</strong> or <strong>.xlsx</strong> file
                  <div className="field-hint">Max 10MB</div>
                </>
              )}
            </label>
            <input
              id="import-file"
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              style={{ display: "none" }}
              onChange={(e) => handleFile(e.target.files[0])}
            />

            <div style={{ marginTop: 16 }}>
              <button className="btn btn-primary" disabled={!file || busy} onClick={runPreview}>
                {busy ? "Reading file..." : "Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {preview && (
        <div className="panel">
          <div className="panel-header">
            <h3>Confirm column mapping</h3>
            <span className="field-hint">{preview.totalRows} rows detected</span>
          </div>
          <div className="panel-body">
            <p className="field-hint" style={{ marginBottom: 12 }}>
              We matched what we could automatically. Adjust any field below, then import.
            </p>

            {preview.availableFields.map((field) => (
              <div className="mapping-row" key={field}>
                <span style={{ textTransform: "capitalize", fontWeight: 600 }}>{field}</span>
                <span style={{ color: "var(--muted)" }}>→</span>
                <select
                  value={mapping[field] || ""}
                  onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                >
                  <option value="">— not mapped —</option>
                  {preview.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <h3 style={{ marginTop: 22, marginBottom: 10, fontSize: 13.5 }}>Preview (first 5 rows)</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    {preview.headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.preview.map((row, i) => (
                    <tr key={i}>
                      {preview.headers.map((h) => (
                        <td key={h}>{String(row[h])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="modal-actions" style={{ justifyContent: "flex-start", marginTop: 20 }}>
              <button className="btn btn-secondary" onClick={reset}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={commit} disabled={busy}>
                {busy ? "Importing..." : `Import ${preview.totalRows} rows`}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
