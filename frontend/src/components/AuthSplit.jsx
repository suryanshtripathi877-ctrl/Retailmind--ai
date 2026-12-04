// Split-screen layout for sign in and sign up.
// Left: brand panel with animated rings and one features box. Right: the form.
const FEATURES = [
  { title: "Live dashboard", text: "Revenue, profit and trends, updated from real sales." },
  { title: "Products and sales", text: "Manage your catalogue and log every sale." },
  { title: "Import in minutes", text: "Bring in CSV or Excel with automatic mapping." },
  { title: "Multi-store and team", text: "Run several stores and control who sees what." },
  { title: "Demand forecasting", text: "Know next week's demand before it arrives." },
  { title: "AI copilot", text: "Ask questions in plain language, get answers from your data." },
];

export default function AuthSplit({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="auth-split">
      <aside className="auth-brand">
        <div className="auth-rings" aria-hidden>
          <span /><span /><span />
        </div>

        <div className="auth-brand-top">
          <div className="auth-logo">RetailMind <b>AI</b></div>
        </div>

        <div className="auth-brand-body">
          <div className="auth-kicker">Retail intelligence, made clear</div>
          <h2 className="auth-headline">Make every retail decision count.</h2>
          <p className="auth-lead">
            One workspace to understand your sales, stay ahead of inventory, and turn business data into confident next steps.
          </p>

          <div className="auth-features">
            <div className="auth-features-title">What you get</div>
            <div className="auth-features-grid">
              {FEATURES.map((f, i) => (
                <div className="auth-feature" key={f.title} style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                  <div className="auth-feature-title">{f.title}</div>
                  <div className="auth-feature-text">{f.text}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="auth-brand-foot">© 2026 RetailMind AI · Retail operations platform</div>
      </aside>

      <main className="auth-panel">
        <div className="auth-card">
          <div className="auth-eyebrow">{eyebrow}</div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          <div className="auth-footer">{footer}</div>
        </div>
      </main>
    </div>
  );
}
