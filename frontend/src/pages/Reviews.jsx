import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Reviews() {
  const [status, setStatus] = useState("pending");
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState("");

  const load = () =>
    api
      .get(`/reviews?status=${status}`)
      .then(({ data }) => setReviews(data.reviews))
      .catch((err) => setError(err.response?.data?.message || "Reviews load nahi ho paaye."));

  useEffect(() => {
    setError("");
    load();
  }, [status]);

  const moderate = async (id, next) => {
    try {
      await api.patch(`/reviews/${id}`, { status: next });
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Update nahi ho paaya.");
    }
  };

  return (
    <Layout title="Reviews">
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer reviews</h1>
          <p className="page-sub">Reviews shop par dikhne se pehle yahan approve karein.</p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {["pending", "approved", "rejected"].map((s) => (
          <button
            key={s}
            className={`btn ${status === s ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setStatus(s)}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel-body">
          {reviews.length === 0 ? (
            <p className="field-hint">Koi {status} review nahi hai.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="shop-card" style={{ marginBottom: 10 }}>
                <strong>{r.productName}</strong>
                <div className="field-hint">
                  {r.customerName} · {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)} · {new Date(r.createdAt).toLocaleDateString()}
                </div>
                {r.comment && <p>{r.comment}</p>}
                <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                  {r.status !== "approved" && (
                    <button className="btn btn-primary" onClick={() => moderate(r.id, "approved")}>Approve</button>
                  )}
                  {r.status !== "rejected" && (
                    <button className="btn btn-danger" onClick={() => moderate(r.id, "rejected")}>Reject</button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}
