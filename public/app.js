const $ = (id) => document.getElementById(id);

const state = {
  weather: null,
  status: null,
  location: "",
  calCursor: new Date(),
};

async function fetchJSON(url) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  return r.json();
}

async function loadAll() {
  try {
    const qs = state.location ? "?q=" + encodeURIComponent(state.location) : "";
    const [weather, status] = await Promise.all([
      fetchJSON("/api/weather" + qs).catch(() => null),
      fetchJSON("/api/status").catch(() => ({})),
    ]);
    if (weather) state.weather = weather;
    if (status) state.status = status;
    render();
  } catch (e) {
    console.error(e);
  }
}

const pad = (n) => n.toString().padStart(2, "0");

function moodFromCondition(cond, isDay) {
  if (!cond) return "cloudy";
  const c = cond.toLowerCase();
  if (/(thunder|storm)/.test(c)) return "stormy";
  if (/(snow|sleet|blizzard|ice)/.test(c)) return "snowy";
  if (/(rain|drizzle|shower)/.test(c)) return "rainy";
  if (/(cloud|overcast|mist|fog|haze)/.test(c)) return "cloudy";
  if (/(clear|sun)/.test(c)) return isDay ? "sunny" : "clear-night";
  return isDay ? "sunny" : "clear-night";
}

const MOOD_PHOTO = {
  sunny:         "/images/HotSunny.png",
  "clear-night": "/images/Cold%20Snowy.png",
  cloudy:        "/images/Medium%20Temprature%20.png",
  rainy:         "/images/Rainy.png",
  stormy:        "/images/Rainy.png",
  snowy:         "/images/Cold%20Snowy.png",
};

let lastMoodPhoto = null;
function applyBackgroundPhoto(mood) {
  if (mood === lastMoodPhoto) return;
  lastMoodPhoto = mood;
  const url = MOOD_PHOTO[mood] || MOOD_PHOTO.cloudy;
  const img = $("heroBg");

  img.classList.remove("ready");
  const pre = new Image();
  pre.onload = () => {
    img.src = pre.src;
    requestAnimationFrame(() => img.classList.add("ready"));
  };
  pre.onerror = () => { /* missing file — CSS scene remains */ };
  pre.src = url;
}

function applyMood(mood) {
  document.body.dataset.mood = mood;
  applyBackgroundPhoto(mood);
  const fx = $("fx");
  fx.innerHTML = "";
  if (mood === "rainy" || mood === "stormy") {
    const count = mood === "stormy" ? 140 : 90;
    for (let i = 0; i < count; i++) {
      const d = document.createElement("span");
      d.className = "raindrop";
      d.style.left = Math.random() * 100 + "vw";
      d.style.animationDuration = 0.6 + Math.random() * 0.8 + "s";
      d.style.animationDelay = -Math.random() * 2 + "s";
      d.style.opacity = 0.3 + Math.random() * 0.5;
      fx.appendChild(d);
    }
  } else if (mood === "snowy") {
    for (let i = 0; i < 70; i++) {
      const s = document.createElement("span");
      s.className = "snowflake";
      s.textContent = "❄";
      s.style.left = Math.random() * 100 + "vw";
      s.style.animationDuration = 6 + Math.random() * 8 + "s";
      s.style.animationDelay = -Math.random() * 6 + "s";
      s.style.opacity = 0.4 + Math.random() * 0.6;
      s.style.fontSize = 8 + Math.random() * 14 + "px";
      fx.appendChild(s);
    }
  } else if (mood === "clear-night") {
    for (let i = 0; i < 140; i++) {
      const st = document.createElement("span");
      st.className = "star";
      st.style.left = Math.random() * 100 + "vw";
      st.style.top = Math.random() * 75 + "vh";
      st.style.animationDelay = -Math.random() * 3 + "s";
      fx.appendChild(st);
    }
  }
}

function phrasesFor(cond, isDay, tempC) {
  const c = (cond || "").toLowerCase();
  if (/thunder|storm/.test(c)) return ["Storm", "with Heavy Rain", "Expect loud downpours and gusty winds. Outdoor irrigation is on pause — the sky is doing the work today."];
  if (/heavy rain/.test(c))    return ["Heavy Rain", "across the fields", "A generous soak from the clouds. The pump holds while the soil drinks."];
  if (/rain|drizzle|shower/.test(c)) return ["Soft Rain", "through the hour", "Gentle showers dress the leaves. The earth is being watered without lifting a finger."];
  if (/snow|sleet|blizzard|ice/.test(c)) return ["Snowfall", "dusting the rows", "Fine flakes settle across the field. Keep the pump off and the soil insulated."];
  if (/fog|mist|haze/.test(c)) return ["Morning Mist", "holding the valley", "A still curtain of water suspended in the air. Visibility is low, humidity is high."];
  if (/overcast/.test(c))      return ["Quiet Overcast", "across the horizon", "Low light, still air. A calm day to check the sensors and let the crops breathe."];
  if (/cloud|partly/.test(c))  return ["Drifting Clouds", "over the field", "Scattered cover with flashes of clear sky. A balanced day for the crop."];
  if (!isDay && /clear/.test(c)) return ["Clear Night", "under the stars", "Cold air, dark sky, steady moisture. The system monitors quietly through the night."];
  if (/clear|sun/.test(c) && tempC >= 33) return ["Sun-Scorched", "afternoon", "Heat is climbing. Soil loses water quickly — the pump is ready to step in."];
  if (/clear|sun/.test(c))     return ["Clear Skies", "above the field", "Wide open light and warmth. A classic growing day across the rows."];
  return [cond || "Weather", "in your field", "Live conditions straight from your station."];
}

function render() {
  const w = state.weather;
  const s = state.status || {};

  if (w) {
    const mood = moodFromCondition(w.current.condition, w.current.isDay);
    applyMood(mood);

    const [top, bottom, desc] = phrasesFor(w.current.condition, w.current.isDay, w.current.tempC);
    $("headlineTop").textContent = top;
    $("headlineBottom").textContent = bottom;
    $("description").textContent = desc;

    $("locName").textContent = w.location.name;
    $("mainTemp").textContent = Math.round(w.current.tempC);
    $("mcWind").textContent = Math.round(w.current.windKph);
    $("mcHum").textContent = w.current.humidity;
    $("mcRain").textContent = w.maxChanceNext4h ?? w.forecastToday.dailyChanceOfRain ?? 0;

    $("rainPct").textContent = w.maxChanceNext4h ?? 0;
    if (w.rainExpectedNext4h) {
      $("rainVerdict").textContent = "Rain incoming";
      $("rainSub").textContent = "pump will hold";
    } else {
      $("rainVerdict").textContent = "Staying dry";
      $("rainSub").textContent = "no rain expected";
    }

    renderHourStrip(w.hours);
    renderAnalytics();
  }

  if (s && s.soilMoisture !== undefined) {
    renderSoil(s.soilMoisture, s.soilStatus, s.dryThreshold ?? 700);
    renderPump(!!s.pumpOn, s.message);
  } else {
    renderSoilPlaceholder();
    renderPumpPlaceholder();
  }
}

function renderHourStrip(hours) {
  const el = $("hourStrip");
  el.innerHTML = "";
  if (!hours) return;
  const now = new Date();
  const currentHour = now.getHours();
  const startIdx = hours.findIndex((h) => new Date(h.time).getHours() === currentHour);
  const slice = hours.slice(Math.max(startIdx, 0), Math.max(startIdx, 0) + 7);
  slice.forEach((h, idx) => {
    const d = new Date(h.time);
    const chip = document.createElement("div");
    chip.className = "hour-chip" + (idx === 0 ? " now" : "");
    const icon = h.icon?.startsWith("//") ? "https:" + h.icon : h.icon;
    chip.innerHTML = `
      <div class="hour-chip-row">
        <span class="hour-chip-temp">${Math.round(h.tempC)}<small>°</small></span>
        <img src="${icon}" alt="">
      </div>
      <div class="hour-chip-time">${idx === 0 ? "Now" : pad(d.getHours()) + ":00"}</div>
    `;
    el.appendChild(chip);
  });
}

function renderSoilPlaceholder() {
  $("soilVal").textContent = "—";
  $("soilStatus").textContent = "Data Will Display";
  $("soilSub").textContent = "once connected";
  const mini = $("miniGauge");
  mini.style.strokeDashoffset = "163";
  mini.setAttribute("stroke", "rgba(255,255,255,.35)");
}
function renderPumpPlaceholder() {
  $("pumpOrb").classList.remove("on");
  $("pumpState").textContent = "Data Will Display";
  $("pumpMsg").textContent = "once connected";
}

function renderSoil(val, status, dryThreshold) {
  const mini = $("miniGauge");
  const circ = 163;
  const pct = Math.max(0, Math.min(1, val / 1023));
  $("soilVal").textContent = val;
  $("soilStatus").textContent = status || "—";
  let sub = "raw 0–1023";
  if (val >= 950) sub = "extremely dry";
  else if (val >= dryThreshold) sub = "needs water";
  else if (val >= 400) sub = "healthy range";
  else sub = "fully saturated";
  $("soilSub").textContent = sub;

  let color = "#7de3ff";
  if (val >= 950) color = "#ff8f9e";
  else if (val >= dryThreshold) color = "#ffd08a";
  else if (val >= 400) color = "#9cf2c0";
  else color = "#9cc4ff";
  mini.setAttribute("stroke", color);
  mini.style.strokeDashoffset = String(circ - circ * pct);
}

function renderPump(on, message) {
  const orb = $("pumpOrb");
  if (on) {
    orb.classList.add("on");
    $("pumpState").textContent = "Active";
  } else {
    orb.classList.remove("on");
    $("pumpState").textContent = "Holding";
  }
  if (message) $("pumpMsg").textContent = message;
}

/* ==================== ANALYTICS ==================== */
function renderAnalytics() {
  const w = state.weather;
  if (!w || !w.hours) return;
  const hours = w.hours;
  const temps = hours.map((h) => h.tempC);
  const rains = hours.map((h) => h.chanceOfRain);
  const maxT = Math.max(...temps);
  const minT = Math.min(...temps);
  const avgT = temps.reduce((a, b) => a + b, 0) / temps.length;
  const maxRain = Math.max(...rains);
  const avgRain = Math.round(rains.reduce((a, b) => a + b, 0) / rains.length);

  // stat tiles
  $("anStats").innerHTML = `
    <div class="an-tile">
      <div class="an-tile-label">PEAK HIGH</div>
      <div class="an-tile-val">${Math.round(maxT)}<small>°C</small></div>
      <div class="an-tile-sub">warmest hour today</div>
    </div>
    <div class="an-tile">
      <div class="an-tile-label">OVERNIGHT LOW</div>
      <div class="an-tile-val">${Math.round(minT)}<small>°C</small></div>
      <div class="an-tile-sub">coolest hour today</div>
    </div>
    <div class="an-tile">
      <div class="an-tile-label">AVG RAIN CHANCE</div>
      <div class="an-tile-val">${avgRain}<small>%</small></div>
      <div class="an-tile-sub">across 24 hours</div>
    </div>
    <div class="an-tile">
      <div class="an-tile-label">CURRENT WIND</div>
      <div class="an-tile-val">${Math.round(w.current.windKph)}<small>km/h</small></div>
      <div class="an-tile-sub">${w.current.windDir || ""}</div>
    </div>
  `;

  $("anTempRange").textContent =
    `low ${Math.round(minT)}° · avg ${Math.round(avgT)}° · high ${Math.round(maxT)}°`;
  $("anRainSub").textContent = `peak ${maxRain}%`;

  drawTempChart(hours);
  drawRainChart(hours);
}

function drawTempChart(hours) {
  const svg = $("anTempSvg");
  const W = 800, H = 220, PAD_L = 36, PAD_R = 14, PAD_T = 20, PAD_B = 32;
  const temps = hours.map((h) => h.tempC);
  const maxT = Math.max(...temps);
  const minT = Math.min(...temps);
  const range = Math.max(1, maxT - minT);
  const x = (i) => PAD_L + ((W - PAD_L - PAD_R) * i) / (hours.length - 1);
  const y = (t) => PAD_T + (H - PAD_T - PAD_B) * (1 - (t - minT) / range);

  const linePts = hours.map((h, i) => `${x(i)},${y(h.tempC)}`).join(" ");
  const areaPts = `${PAD_L},${H - PAD_B} ${linePts} ${x(hours.length - 1)},${H - PAD_B}`;

  // y-axis ticks
  let yTicks = "";
  for (let k = 0; k <= 4; k++) {
    const t = minT + (range * k) / 4;
    const yy = y(t);
    yTicks += `
      <line class="axis" x1="${PAD_L}" x2="${W - PAD_R}" y1="${yy}" y2="${yy}" />
      <text class="tick-label" x="${PAD_L - 8}" y="${yy + 3}" text-anchor="end">${Math.round(t)}°</text>
    `;
  }
  // x-axis ticks (every 4h)
  let xTicks = "";
  for (let i = 0; i < hours.length; i += 4) {
    const d = new Date(hours[i].time);
    xTicks += `<text class="tick-label" x="${x(i)}" y="${H - 10}" text-anchor="middle">${pad(d.getHours())}:00</text>`;
  }

  svg.innerHTML = `
    <defs>
      <linearGradient id="tempFill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="rgba(255,200,140,.6)"/>
        <stop offset="1" stop-color="rgba(255,200,140,0)"/>
      </linearGradient>
    </defs>
    ${yTicks}
    <polygon class="area" points="${areaPts}" />
    <polyline class="line" points="${linePts}" />
    ${xTicks}
  `;
}

function drawRainChart(hours) {
  const svg = $("anRainSvg");
  const W = 800, H = 200, PAD_L = 36, PAD_R = 14, PAD_T = 16, PAD_B = 30;
  const innerW = W - PAD_L - PAD_R;
  const innerH = H - PAD_T - PAD_B;
  const barW = innerW / hours.length - 4;
  const maxY = 100;
  const y = (v) => PAD_T + innerH * (1 - v / maxY);

  let bars = "";
  hours.forEach((h, i) => {
    const xx = PAD_L + i * (innerW / hours.length) + 2;
    const vh = innerH * (h.chanceOfRain / maxY);
    bars += `<rect class="bar" x="${xx}" y="${y(h.chanceOfRain)}" width="${barW}" height="${vh}" rx="3"/>`;
  });

  let yTicks = "";
  [0, 25, 50, 75, 100].forEach((v) => {
    yTicks += `
      <line class="axis" x1="${PAD_L}" x2="${W - PAD_R}" y1="${y(v)}" y2="${y(v)}" />
      <text class="tick-label" x="${PAD_L - 8}" y="${y(v) + 3}" text-anchor="end">${v}%</text>
    `;
  });
  let xTicks = "";
  for (let i = 0; i < hours.length; i += 4) {
    const d = new Date(hours[i].time);
    const xx = PAD_L + i * (innerW / hours.length) + barW / 2 + 2;
    xTicks += `<text class="tick-label" x="${xx}" y="${H - 8}" text-anchor="middle">${pad(d.getHours())}:00</text>`;
  }

  svg.innerHTML = `
    <defs>
      <linearGradient id="rainFill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#9ad8ff"/>
        <stop offset="1" stop-color="#5b8cff"/>
      </linearGradient>
    </defs>
    ${yTicks}
    ${bars}
    ${xTicks}
  `;
}

/* ==================== CALENDAR ==================== */
function renderCalendar() {
  const cur = state.calCursor;
  const year = cur.getFullYear();
  const month = cur.getMonth();
  const today = new Date();
  const monthNames = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  $("calTitle").textContent = `${monthNames[month]} ${year}`;

  const firstOfMonth = new Date(year, month, 1);
  const startDow = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrev = new Date(year, month, 0).getDate();

  const grid = $("calGrid");
  grid.innerHTML = "";

  // leading days from prev month
  for (let i = startDow - 1; i >= 0; i--) {
    const d = daysInPrev - i;
    grid.appendChild(makeCell(d, "other"));
  }
  // current month
  for (let d = 1; d <= daysInMonth; d++) {
    const cellDate = new Date(year, month, d);
    const classes = [];
    if (cellDate.toDateString() === today.toDateString()) classes.push("today");
    else if (cellDate.getDay() === 0 || cellDate.getDay() === 6) classes.push("weekend");
    grid.appendChild(makeCell(d, classes.join(" ")));
  }
  // trailing days to fill 6 weeks (42 cells)
  const total = startDow + daysInMonth;
  const trailing = Math.ceil(total / 7) * 7 - total;
  for (let d = 1; d <= trailing; d++) {
    grid.appendChild(makeCell(d, "other"));
  }
}

function makeCell(day, classes) {
  const el = document.createElement("div");
  el.className = "cal-cell " + classes;
  const isToday = classes.includes("today");
  el.innerHTML = `<span class="cal-day">${day}</span>${isToday ? '<span class="cal-today-mark">Today</span>' : ""}`;
  if (!classes.includes("other")) {
    el.addEventListener("click", () => {
      toast(`${day} — day detail coming soon`);
    });
  }
  return el;
}

$("calPrev").addEventListener("click", () => {
  state.calCursor = new Date(state.calCursor.getFullYear(), state.calCursor.getMonth() - 1, 1);
  renderCalendar();
});
$("calNext").addEventListener("click", () => {
  state.calCursor = new Date(state.calCursor.getFullYear(), state.calCursor.getMonth() + 1, 1);
  renderCalendar();
});

/* ==================== TOAST ==================== */
let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

/* ==================== SEARCH ==================== */
const searchBtn = $("searchBtn");
const searchPanel = $("searchPanel");
const searchInput = $("searchInput");
const searchResults = $("searchResults");
let searchDebounce;

function toggleSearch(show) {
  if (show === undefined) show = searchPanel.hidden;
  searchPanel.hidden = !show;
  searchBtn.classList.toggle("active", show);
  if (show) {
    setTimeout(() => searchInput.focus(), 50);
    renderRecents();
  }
}
searchBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleSearch(); });
document.addEventListener("click", (e) => {
  if (!searchPanel.hidden && !searchPanel.contains(e.target) && e.target !== searchBtn) {
    toggleSearch(false);
  }
});
searchInput.addEventListener("input", () => {
  const q = searchInput.value.trim();
  clearTimeout(searchDebounce);
  if (!q) return renderRecents();
  searchDebounce = setTimeout(async () => {
    try {
      const results = await fetchJSON("/api/search?q=" + encodeURIComponent(q));
      renderResults(results);
    } catch { renderResults([]); }
  }, 250);
});
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleSearch(false);
  if (e.key === "Enter" && searchInput.value.trim()) {
    pickLocation(searchInput.value.trim(), searchInput.value.trim());
  }
});

function renderResults(list) {
  searchResults.innerHTML = "";
  if (!list || !list.length) {
    searchResults.innerHTML = `<div class="search-empty">No matches. Try another city.</div>`;
    return;
  }
  list.slice(0, 8).forEach((r) => {
    const el = document.createElement("div");
    el.className = "search-result";
    el.innerHTML = `${r.name}<small>${[r.region, r.country].filter(Boolean).join(" · ")}</small>`;
    el.addEventListener("click", () => {
      pickLocation(`${r.lat},${r.lon}`, `${r.name}, ${r.country}`);
    });
    searchResults.appendChild(el);
  });
}

function renderRecents() {
  const recents = JSON.parse(localStorage.getItem("recents") || "[]");
  if (!recents.length) {
    searchResults.innerHTML = `<div class="search-empty">Start typing to search anywhere on Earth.</div>`;
    return;
  }
  searchResults.innerHTML = "";
  recents.forEach((r) => {
    const el = document.createElement("div");
    el.className = "search-result";
    el.innerHTML = `${r.label}<small>recent</small>`;
    el.addEventListener("click", () => pickLocation(r.q, r.label));
    searchResults.appendChild(el);
  });
}

function pickLocation(q, label) {
  state.location = q;
  const recents = JSON.parse(localStorage.getItem("recents") || "[]");
  const next = [{ q, label }, ...recents.filter((r) => r.q !== q)].slice(0, 5);
  localStorage.setItem("recents", JSON.stringify(next));
  toggleSearch(false);
  searchInput.value = "";
  toast("Loading " + label + "…");
  loadAll();
}

/* ==================== FAVORITE ==================== */
$("favBtn").addEventListener("click", () => {
  const w = state.weather;
  if (!w) return toast("Nothing to save yet.");
  const q = state.location || w.location.name;
  const label = w.location.name + (w.location.country ? ", " + w.location.country : "");
  const favs = JSON.parse(localStorage.getItem("favs") || "[]");
  if (favs.some((f) => f.q === q)) return toast("Already saved.");
  favs.push({ q, label });
  localStorage.setItem("favs", JSON.stringify(favs));
  toast("Saved " + label);
});

/* ==================== VIEW SWITCHING ==================== */
function switchView(name) {
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.dataset.view === name));
  document.querySelectorAll(".snav[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  if (name === "analytics") renderAnalytics();
  if (name === "calendar") renderCalendar();
}
document.querySelectorAll(".snav[data-view]").forEach((b) => {
  b.addEventListener("click", () => switchView(b.dataset.view));
});
document.querySelectorAll(".snav[data-action='search']").forEach((b) => {
  b.addEventListener("click", (e) => { e.stopPropagation(); toggleSearch(true); });
});

/* ==================== MISC ==================== */
$("logoutBtn").addEventListener("click", () => toast("Logout — demo only"));
$("refreshBtn").addEventListener("click", () => {
  toast("Refreshing…");
  loadAll();
});

loadAll();
setInterval(loadAll, 60000);
