import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import api from "../api/axios";

export default function Reorder() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/reorder")
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.response?.data?.message || "Reorder list load nahi ho paayi."));
  }, []);

  return (
    <Layout title="Reorder">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reorder suggestions</h1>
          <p className="page-sub">
            Pichle {data?.windowDays || 30} din ki sales ke hisaab se. Jo product jaldi khatam hoga, uska order
            suggestion yahan hai, taaki {data?.coverDays || 30} din ka stock ho.
          </p>
        </div>
      </div>

      {error && <div className="banner-error">{error}</div>}

      <div className="panel">
        <div className="panel-body">
          {!data ? (
            <p className="field-hint">Loading...</p>
          ) : data.items.length === 0 ? (
            <p className="field-hint">Abhi koi reorder ki zaroorat nahi hai.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Stock</th>
                    <th>Roz ki sale</th>
                    <th>Kitne din chalega</th>
                    <th>Order karein</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.name}</td>
                      <td>{i.stock}</td>
                      <td>{i.avgDaily}</td>
                      <td>{i.daysLeft} din</td>
                      <td><strong>{i.suggestedQty}</strong></td>
                      <td>
                        <span className={`pill ${i.urgency === "now" ? "pill-brick" : "pill-amber"}`}>
                          {i.urgency === "now" ? "Abhi order karein" : "Jaldi"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="field-hint" style={{ marginTop: 12 }}>
            Ye sirf suggestion hai. Supplier ko order aap khud bhejein, aur stock aane par Products page par update karein.
          </p>
        </div>
      </div>
    </Layout>
  );
}
