import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import customerApi from "../api/customerApi";

export default function Shop() {
  const { businessId } = useParams();
  const navigate = useNavigate();
  const hasToken = !!localStorage.getItem("rm_customer_token");
  const [shop, setShop] = useState(null);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState([
    { from: "bot", text: "Namaste! Products, price, rating, availability ya store address ke baare mein poochhein." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [reviewFor, setReviewFor] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [cart, setCart] = useState({});
  const [orderForm, setOrderForm] = useState({ name: "", phone: "", fulfillment: "pickup", address: "" });
  const [placing, setPlacing] = useState(false);
  const [orderNote, setOrderNote] = useState("");
  const [myOrders, setMyOrders] = useState([]);
  const [showOrders, setShowOrders] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!hasToken) return;
    customerApi
      .get(`/public/${businessId}`)
      .then(({ data }) => setShop(data))
      .catch((err) => setError(err.response?.data?.message || "Shop load nahi ho paayi."));
  }, [businessId, hasToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadMyOrders = () =>
    customerApi
      .get(`/public/${businessId}/orders/mine`)
      .then(({ data }) => setMyOrders(data.orders))
      .catch(() => {});

  useEffect(() => {
    if (hasToken) loadMyOrders();
  }, [businessId, hasToken]);

  if (!hasToken) return <Navigate to={`/shop/${businessId}/login`} replace />;

  const addToCart = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }));
  const changeQty = (id, delta) =>
    setCart((c) => {
      const n = (c[id] || 0) + delta;
      const next = { ...c };
      if (n <= 0) delete next[id];
      else next[id] = n;
      return next;
    });
  const cartLines = Object.entries(cart)
    .map(([id, qty]) => {
      const p = (shop?.products || []).find((x) => x.id === id);
      return p ? { id, qty, p, line: p.price * qty } : null;
    })
    .filter(Boolean);
  const cartTotal = cartLines.reduce((s, l) => s + l.line, 0);
  const setOrder = (k) => (e) => setOrderForm({ ...orderForm, [k]: e.target.value });

  const cancelOrder = async (orderNumber) => {
    if (!window.confirm(`Order ${orderNumber} cancel karna hai?`)) return;
    try {
      await customerApi.post(`/public/${businessId}/orders/${orderNumber}/cancel`);
      setOrderNote(`Order ${orderNumber} cancel ho gaya.`);
      loadMyOrders();
    } catch (err) {
      setOrderNote(err.response?.data?.message || "Cancel nahi ho paaya.");
    }
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    setOrderNote("");
    setPlacing(true);
    try {
      const { data } = await customerApi.post(`/public/${businessId}/orders`, {
        name: orderForm.name,
        phone: orderForm.phone,
        fulfillment: orderForm.fulfillment,
        address: orderForm.address,
        items: cartLines.map((l) => ({ productId: l.id, quantity: l.qty })),
      });
      setCart({});
      setOrderNote(`Order ${data.orderNumber} place ho gaya. Total ₹${data.total}, cash on delivery.`);
      loadMyOrders();
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("rm_customer_token");
        navigate(`/shop/${businessId}/login`);
        return;
      }
      setOrderNote(err.response?.data?.message || "Order place nahi ho paaya. Dobara try karein.");
    } finally {
      setPlacing(false);
    }
  };

  const categories = [...new Set((shop?.products || []).map((p) => p.category).filter(Boolean))].sort();
  const visible = (shop?.products || []).filter(
    (p) =>
      (!category || p.category === category) &&
      p.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  const submitReview = async (e, productId) => {
    e.preventDefault();
    setReviewNote("");
    try {
      const { data } = await customerApi.post(`/public/${businessId}/products/${productId}/reviews`, {
        rating: reviewRating,
        comment: reviewText,
      });
      setReviewNote(data.message);
      setReviewText("");
      setReviewFor(null);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("rm_customer_token");
        navigate(`/shop/${businessId}/login`);
        return;
      }
      setReviewNote(err.response?.data?.message || "Review save nahi ho paaya.");
    }
  };

  const logout = () => {
    localStorage.removeItem("rm_customer_token");
    navigate(`/shop/${businessId}/login`);
  };

  const send = async (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setMessages((m) => [...m, { from: "you", text }]);
    setInput("");
    setBusy(true);
    try {
      const { data } = await customerApi.post(`/public/${businessId}/chat`, { message: text });
      setMessages((m) => [...m, { from: "bot", text: data.reply }]);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("rm_customer_token");
        navigate(`/shop/${businessId}/login`);
        return;
      }
      setMessages((m) => [
        ...m,
        { from: "bot", text: err.response?.data?.message || "Abhi jawab nahi de paa raha. Thodi der baad try karein." },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shop-wrap">
      <header className="shop-header">
        <div>
          <h1 className="page-title" style={{ fontSize: 22 }}>{shop?.business.name || "Shop"}</h1>
          {shop?.business.location && <p className="page-sub">{shop.business.location}</p>}
        </div>
        <button className="btn btn-secondary" onClick={logout}>Log out</button>
      </header>

      {error && <div className="banner-error">{error}</div>}

      <div className="shop-layout">
        <section>
          <h3 className="shop-section">Products</h3>
          <div className="cart-panel">
            <div className="cart-head">
              <h3 className="shop-section" style={{ margin: 0 }}>Your cart</h3>
              <button className="shop-link" onClick={() => setShowOrders(!showOrders)}>
                {showOrders ? "Hide my orders" : "My orders"}
              </button>
            </div>

            {showOrders && (
              <div className="my-orders">
                {myOrders.length === 0 ? (
                  <p className="field-hint">Abhi koi order nahi hai.</p>
                ) : (
                  myOrders.map((o) => (
                    <div key={o.orderNumber} className="order-row">
                      <strong>{o.orderNumber}</strong>{" "}
                      <span className={`pill ${o.status === "delivered" ? "pill-emerald" : o.status === "cancelled" ? "pill-brick" : "pill-amber"}`}>
                        {o.status}
                      </span>
                      <div className="field-hint">
                        ₹{o.total} · {o.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}
                      </div>
                      {o.status === "new" && (
                        <button className="shop-link" onClick={() => cancelOrder(o.orderNumber)}>
                          Cancel order
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {cartLines.length === 0 ? (
              <p className="field-hint">Cart khali hai. Product ke neeche "Add to cart" dabayein.</p>
            ) : (
              <form className="order-form" onSubmit={placeOrder}>
                {cartLines.map((l) => (
                  <div key={l.id} className="cart-line">
                    <span>{l.p.name}</span>
                    <div className="qty">
                      <button type="button" onClick={() => changeQty(l.id, -1)}>-</button>
                      <span>{l.qty}</span>
                      <button type="button" onClick={() => changeQty(l.id, 1)}>+</button>
                    </div>
                    <span>₹{l.line}</span>
                  </div>
                ))}
                <div className="cart-total">
                  <strong>Total ₹{cartTotal}</strong> <span className="field-hint">Cash on delivery</span>
                </div>
                <div className="field">
                  <label>Naam</label>
                  <input value={orderForm.name} onChange={setOrder("name")} required maxLength={80} />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input value={orderForm.phone} onChange={setOrder("phone")} required placeholder="98765 43210" />
                </div>
                <div className="field">
                  <label>Kaise lenge?</label>
                  <select value={orderForm.fulfillment} onChange={setOrder("fulfillment")}>
                    <option value="pickup">Store se pickup</option>
                    <option value="delivery">Home delivery</option>
                  </select>
                </div>
                {orderForm.fulfillment === "delivery" && (
                  <div className="field">
                    <label>Address</label>
                    <textarea value={orderForm.address} onChange={setOrder("address")} rows={2} maxLength={300} required />
                  </div>
                )}
                <button className="btn btn-primary btn-block" type="submit" disabled={placing}>
                  {placing ? "Placing order..." : "Place order"}
                </button>
              </form>
            )}
            {orderNote && <p className="field-hint" style={{ marginTop: 10 }}>{orderNote}</p>}
          </div>

          <div className="shop-filters">
            <input
              placeholder="Product search karein..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Sab categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          {reviewNote && <p className="field-hint" style={{ marginBottom: 10 }}>{reviewNote}</p>}
          <div className="shop-grid">
            {visible.map((p) => (
              <div className="shop-card" key={p.id}>
                {p.photoUrl && <img className="shop-photo" src={p.photoUrl} alt={p.name} />}
                <div className="field-hint">{p.category}</div>
                <strong>{p.name}</strong>
                <div className="shop-price">₹{p.price}</div>
                <div className="field-hint">
                  {p.rating != null
                    ? `★ ${p.rating} / 5${p.reviewCount ? ` (${p.reviewCount} reviews)` : ""}`
                    : "No rating yet"}
                </div>
                <span className={`pill ${p.inStock ? "pill-emerald" : "pill-brick"}`}>
                  {p.inStock ? "In stock" : "Out of stock"}
                </span>
                {p.inStock &&
                  (cart[p.id] ? (
                    <div className="qty">
                      <button onClick={() => changeQty(p.id, -1)}>-</button>
                      <span>{cart[p.id]}</span>
                      <button onClick={() => changeQty(p.id, 1)}>+</button>
                    </div>
                  ) : (
                    <button className="btn btn-secondary" onClick={() => addToCart(p.id)}>Add to cart</button>
                  ))}
                <button
                  className="shop-link"
                  onClick={() => setReviewFor(reviewFor === p.id ? null : p.id)}
                >
                  {reviewFor === p.id ? "Cancel" : "Write a review"}
                </button>
                {reviewFor === p.id && (
                  <form className="review-form" onSubmit={(e) => submitReview(e, p.id)}>
                    <select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>
                      ))}
                    </select>
                    <input
                      placeholder="Comment (optional)"
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      maxLength={500}
                    />
                    <button className="btn btn-primary" type="submit">Submit</button>
                  </form>
                )}
              </div>
            ))}
            {visible.length === 0 && <p className="field-hint">Koi product nahi mila.</p>}
          </div>

          <h3 className="shop-section" style={{ marginTop: 24 }}>Stores</h3>
          {(shop?.stores || []).length === 0 ? (
            <p className="field-hint">Store addresses abhi add nahi hue.</p>
          ) : (
            shop.stores.map((s) => (
              <div className="shop-card" key={s.id} style={{ marginBottom: 10 }}>
                <strong>{s.name}</strong>
                <div className="field-hint">{s.location || "Address not added"}</div>
              </div>
            ))
          )}
        </section>

        <section className="chat-box">
          <h3 className="shop-section">Shop assistant</h3>
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`chat-msg chat-${m.from}`}>
                {m.text}
              </div>
            ))}
            {busy && <div className="chat-msg chat-bot">...</div>}
            <div ref={bottomRef} />
          </div>
          {shop && shop.chatEnabled === false ? (
            <p className="field-hint">Shop assistant abhi band hai. Store staff se sampark karein.</p>
          ) : (
                      <form className="chat-input" onSubmit={send}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Poochhein: Milk ka price kya hai?"
              maxLength={500}
            />
            <button className="btn btn-primary" type="submit" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
          )}
        </section>
      </div>
    </div>
  );
}
