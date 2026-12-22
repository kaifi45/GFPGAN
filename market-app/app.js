const pairData = {
  "EUR/USD": { quote: "1.0842", change: "+0.34%", seed: 1, tone: "positive" },
  "GBP/USD": { quote: "1.2974", change: "−0.18%", seed: 2, tone: "negative" },
  "USD/JPY": { quote: "149.82", change: "+0.52%", seed: 3, tone: "positive" },
  "AUD/USD": { quote: "0.6651", change: "−0.07%", seed: 4, tone: "negative" }
};

const navButtons = [...document.querySelectorAll(".nav-item")];
const views = [...document.querySelectorAll(".view")];
const sectionLabel = document.querySelector("#section-label");
const toast = document.querySelector("#toast");
let toastTimer;
const liveQuotes = new Map();
const dataLabels = [...document.querySelectorAll("#market-data-label, #market-data-label-alt")];
const quoteCaption = document.querySelector("#quote-caption");

const currentDate = new Intl.DateTimeFormat("en", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric"
}).format(new Date()).toUpperCase();
document.querySelector("#overview-date").textContent = currentDate;
document.querySelector("#workflow-date").textContent = currentDate;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2500);
}

function showView(name) {
  const viewNames = { overview: "Overview", forex: "Forex markets", costs: "Trading costs", marketing: "Marketing", workflow: "Daily workflow" };
  if (!viewNames[name]) return;
  views.forEach((view) => view.classList.toggle("active", view.id === `${name}-view`));
  navButtons.forEach((button) => button.classList.toggle("active", button.dataset.view === name));
  sectionLabel.textContent = viewNames[name];
  window.location.hash = name;
  if (name === "forex") drawChart(document.querySelector("#market-chart-alt"), currentPair);
}

navButtons.forEach((button) => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach((button) => button.addEventListener("click", () => showView(button.dataset.go)));
window.addEventListener("hashchange", () => showView(location.hash.slice(1) || "overview"));
showView(location.hash.slice(1) || "overview");

function makeSeries(seed, count = 60) {
  let value = 0.48 + seed * 0.04;
  return Array.from({ length: count }, (_, index) => {
    const trend = index / count * (seed % 2 ? 0.10 : -0.08);
    const wave = Math.sin(index * 0.31 + seed) * 0.035 + Math.sin(index * 0.83 + seed * 2) * 0.016;
    value = Math.max(0.15, Math.min(0.82, 0.48 + trend + wave + Math.sin(index * 0.12 + seed) * 0.025));
    return value;
  });
}

function drawChart(canvas, pair) {
  if (!canvas || !canvas.isConnected) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * ratio);
  canvas.height = Math.round(rect.height * ratio);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  const width = rect.width;
  const height = rect.height;
  const pad = { top: 12, right: 8, bottom: 12, left: 8 };
  const chartWidth = width - pad.left - pad.right;
  const chartHeight = height - pad.top - pad.bottom;
  const color = pairData[pair].tone === "positive" ? "#72dda0" : "#e18b86";
  const quote = liveQuotes.get(pair);
  const rates = quote?.values?.map((point) => Number(point.close)).filter(Number.isFinite);
  const series = rates?.length > 1
    ? rates.reverse().map((rate) => (rate - Math.min(...rates)) / (Math.max(...rates) - Math.min(...rates) || 1))
    : makeSeries(pairData[pair].seed);

  ctx.strokeStyle = "#2b3939";
  ctx.lineWidth = 1;
  for (let row = 0; row < 4; row += 1) {
    const y = pad.top + (chartHeight / 3) * row;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  const points = series.map((value, index) => ({
    x: pad.left + (index / (series.length - 1)) * chartWidth,
    y: pad.top + (1 - value) * chartHeight
  }));
  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.lineTo(points.at(-1).x, height - pad.bottom);
  ctx.lineTo(points[0].x, height - pad.bottom);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, pad.top, 0, height - pad.bottom);
  gradient.addColorStop(0, pairData[pair].tone === "positive" ? "#72dda02b" : "#e18b862b");
  gradient.addColorStop(1, "#17222400");
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.beginPath();
  points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.stroke();
  const last = points.at(-1);
  ctx.beginPath();
  ctx.arc(last.x, last.y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

let currentPair = "EUR/USD";
function updatePair(pair) {
  if (!pairData[pair]) return;
  currentPair = pair;
  const data = pairData[pair];
  const quote = liveQuotes.get(pair);
  const price = quote?.price ?? data.quote;
  const change = quote?.percent_change == null ? data.change : `${Number(quote.percent_change) >= 0 ? "+" : ""}${Number(quote.percent_change).toFixed(2)}%`;
  const tone = quote ? (Number(quote.percent_change) >= 0 ? "positive" : "negative") : data.tone;
  document.querySelectorAll("#quote-value, #quote-value-alt").forEach((node) => { node.textContent = price; });
  document.querySelectorAll("#quote-change, #quote-change-alt").forEach((node) => {
    node.textContent = change;
    node.className = tone;
  });
  quoteCaption.textContent = quote ? `Live · 60-minute change · updated ${quote.timestamp} UTC` : "Illustrative quote · not live";
  dataLabels.forEach((label) => {
    label.textContent = quote ? "LIVE" : "SAMPLE";
    label.classList.toggle("live-tag", Boolean(quote));
  });
  document.querySelector("#market-description").textContent = quote
    ? "Live quotes from your configured data provider · chart refreshes every minute."
    : "Sample quotes and chart data · not live market data.";
  document.querySelector("#series-label").textContent = quote ? "1-MINUTE PRICE SERIES" : "SAMPLE PRICE SERIES";
  const pairTitle = document.querySelector("#forex-pair-title");
  if (pairTitle) pairTitle.textContent = pair.replace("/", " / ");
  document.querySelectorAll("#pair-select, #pair-select-alt").forEach((select) => { select.value = pair; });
  drawChart(document.querySelector("#market-chart"), pair);
  drawChart(document.querySelector("#market-chart-alt"), pair);
}

async function refreshQuote(pair) {
  try {
    const response = await fetch(`/api/markets?symbol=${encodeURIComponent(pair)}`, { cache: "no-store" });
    if (!response.ok) {
      showSampleQuote(pair);
      return;
    }
    const quote = await response.json();
    if (quote.symbol !== pair || !Array.isArray(quote.values) || !quote.values.length) {
      showSampleQuote(pair);
      return;
    }
    liveQuotes.set(pair, quote);
    if (currentPair === pair) updatePair(pair);
  } catch {
    showSampleQuote(pair);
  }
}

function showSampleQuote(pair) {
  liveQuotes.delete(pair);
  if (currentPair === pair) updatePair(pair);
}

document.querySelectorAll("#pair-select, #pair-select-alt").forEach((select) => {
  select.addEventListener("change", (event) => {
    updatePair(event.target.value);
    refreshQuote(event.target.value);
  });
});
updatePair(currentPair);
refreshQuote(currentPair);
window.setInterval(() => refreshQuote(currentPair), 60_000);
window.addEventListener("resize", () => {
  drawChart(document.querySelector("#market-chart"), currentPair);
  drawChart(document.querySelector("#market-chart-alt"), currentPair);
});

document.querySelector("#share-button").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast("App link copied. Host this folder to share it.");
  } catch {
    showToast("Open this page over HTTPS to copy a share link.");
  }
});

document.querySelector("#new-campaign").addEventListener("click", () => {
  const name = window.prompt("Name your sample campaign:");
  if (!name?.trim()) return;
  const row = document.createElement("tr");
  const nameCell = document.createElement("td");
  const title = document.createElement("span");
  title.className = "table-title";
  title.textContent = name.trim();
  const details = document.createElement("small");
  details.textContent = "New sample campaign";
  nameCell.append(title, details);
  row.append(nameCell);
  [
    ["Social", "channel-pill"],
    ["● Draft", "campaign-status draft"],
    ["—", ""],
    ["—", ""]
  ].forEach(([text, className]) => {
    const cell = document.createElement("td");
    const label = document.createElement("span");
    label.className = className;
    label.textContent = text;
    cell.append(label);
    row.append(cell);
  });
  document.querySelector("#campaign-list").prepend(row);
  const count = document.querySelector("#campaign-count");
  count.textContent = Number(count.textContent) + 1;
  showToast("Sample campaign added for this session.");
});

function updateTaskProgress() {
  const checks = [...document.querySelectorAll(".workflow-task input")];
  const done = checks.filter((checkbox) => checkbox.checked).length;
  const percent = Math.round((done / checks.length) * 100);
  document.querySelector("#task-count").textContent = `${done} of ${checks.length} done`;
  document.querySelector("#progress-label").textContent = `${percent}%`;
  document.querySelector("#progress-bar").style.width = `${percent}%`;
}
document.querySelectorAll(".workflow-task input").forEach((checkbox) => checkbox.addEventListener("change", updateTaskProgress));

const costSearch = document.querySelector("#cost-search");
costSearch.addEventListener("input", () => {
  const query = costSearch.value.trim().toLowerCase();
  const cards = [...document.querySelectorAll(".cost-card")];
  const matches = cards.filter((card) => {
    const visible = card.dataset.search.includes(query) || card.querySelector("h2").textContent.toLowerCase().includes(query);
    card.hidden = !visible;
    return visible;
  }).length;
  document.querySelector("#cost-count").textContent = `${matches} ${matches === 1 ? "category" : "categories"}`;
  document.querySelector("#cost-empty").hidden = matches !== 0;
});

let installPrompt;
const installButton = document.querySelector("#install-button");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) {
    showToast("Use your browser menu to install this app.");
    return;
  }
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});
window.addEventListener("appinstalled", () => showToast("Northstar installed."));

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}
