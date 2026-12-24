export function icon(name) {
  const icons = {
    home: "⌂", grid: "▦", user: "●", bell: "◷", search: "⌕", pin: "◉",
    layers: "◇", water: "◒", bolt: "ϟ", graduation: "🎓", wifi: "≋",
    parking: "P", phone: "☎", upload: "⇧", profile: "♟", wrench: "⌘",
    leaf: "❧", broom: "🧹", back: "‹", next: "›", star: "★"
  };
  return `<span class="ui-icon" aria-hidden="true">${icons[name] ?? ""}</span>`;
}

export function logo(compact = false) {
  return `
    <div class="brand ${compact ? "brand--compact" : ""}">
      <div class="brand-mark" aria-hidden="true">
        <span class="loop loop--blue"></span>
        <span class="loop loop--gold"></span>
        <span class="brand-house"><i></i><b></b><b></b></span>
      </div>
      <div class="brand-copy"><strong>OPEN</strong><strong>LOOP</strong></div>
    </div>`;
}

export function footer() {
  return `
    <footer class="app-footer">
      <span></span>
      <div><strong>OPEN LOOP</strong><em>Property &amp; Home Services Marketplace</em></div>
      <span></span>
    </footer>`;
}
