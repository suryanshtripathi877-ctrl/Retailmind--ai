// Global click feedback: every button, chip, and link gets a ripple and a pop.
const TARGETS = "button, .btn, .sidebar-link, .chip, .add, .shop-link, .link-btn, .auth-submit";

document.addEventListener("pointerdown", (e) => {
  const el = e.target.closest(TARGETS);
  if (!el || el.disabled) return;

  el.classList.remove("pop");
  void el.offsetWidth; // restart the animation
  el.classList.add("pop");

  const rect = el.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const dot = document.createElement("span");
  dot.className = "ripple";
  dot.style.width = dot.style.height = size + "px";
  dot.style.left = e.clientX - rect.left - size / 2 + "px";
  dot.style.top = e.clientY - rect.top - size / 2 + "px";
  el.appendChild(dot);
  setTimeout(() => dot.remove(), 650);
});

// Stagger shop cards: each card gets a small delay based on its position.
const stagger = () => {
  document.querySelectorAll(".shop-grid .shop-card").forEach((card, i) => {
    card.style.setProperty("--i", i);
  });
};
new MutationObserver(stagger).observe(document.body, { childList: true, subtree: true });
