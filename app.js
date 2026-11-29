// Zerie 67 Smart Room — live Supabase dashboard
// Add the project's PUBLIC publishable/anon key below.
// Never put a service_role or secret key in this file.

const SUPABASE_URL = "https://tqqtvxeiceqonsmaakup.supabase.co";
const SUPABASE_ANON_KEY = "PASTE_YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE";

const $ = (id) => document.getElementById(id);
const REST = `${SUPABASE_URL}/rest/v1`;
const headers = () => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  "Content-Type": "application/json"
});

let ledState = { is_on: false, color: "blue" };
let busy = false;

function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}

function setConnection(online, label) {
  $("connection").classList.toggle("online", online);
  $("connection-label").textContent = label;
}

function renderLed() {
  const on = ledState.is_on;
  const color = ledState.color;
  const button = $("led-toggle");
  button.disabled = busy || !configured();
  button.classList.toggle("on", on);
  button.setAttribute("aria-pressed", String(on));
  button.querySelector("b").textContent = on ? "ON" : "OFF";
  $("bulb-wrap").classList.toggle("on", on);
  $("bulb-wrap").style.setProperty("--led-colour", color === "green" ? "#54e0b0" : "#678aff");
  $("bulb").style.color = on ? (color === "green" ? "#54e0b0" : "#8daaff") : "#64728a";
  $("led-title").textContent = on ? `Light is on · ${color.toUpperCase()}` : "Light is off";
  $("led-description").textContent = "Physical RGB LED · blue and green channels";
  $("led-indicator").classList.toggle("active", on);
  $("led-state").textContent = on ? `ON · ${color.toUpperCase()}` : "OFF";
  $("blue-button").style.outline = color === "blue" ? "2px solid #9db5ff" : "none";
  $("green-button").style.outline = color === "green" ? "2px solid #78f0c4" : "none";
}

function configured() {
  return SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes("PASTE_YOUR_");
}

async function api(path, options = {}) {
  const response = await fetch(`${REST}/${path}`, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) }
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Supabase ${response.status}: ${detail}`);
  }
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function loadSensor() {
  const rows = await api("sensor_data?select=temperature,humidity,created_at&order=created_at.desc&limit=1");
  if (!rows || !rows.length) {
    $("temperature-status").textContent = "Waiting for first ESP32 reading";
    $("humidity-status").textContent = "Waiting for first ESP32 reading";
    return;
  }
  const reading = rows[0];
  $("temperature").textContent = Number(reading.temperature).toFixed(1);
  $("humidity").textContent = Number(reading.humidity).toFixed(1);
  const when = new Date(reading.created_at);
  const ageSeconds = Math.max(0, Math.round((Date.now() - when.getTime()) / 1000));
  const status = ageSeconds < 30 ? "Live sensor reading" : `Last reading ${ageSeconds}s ago`;
  $("temperature-status").textContent = status;
  $("humidity-status").textContent = status;
  $("last-updated").textContent = `UPDATED ${when.toLocaleTimeString()}`;
}

async function loadLed() {
  const rows = await api("led_control?select=id,is_on,color&id=eq.1&limit=1");
  if (rows && rows.length) {
    ledState = { is_on: rows[0].is_on, color: rows[0].color };
    renderLed();
  }
}

async function saveLed(next) {
  if (!configured() || busy) return;
  busy = true;
  renderLed();
  try {
    await api("led_control?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        is_on: next.is_on,
        color: next.color,
        updated_at: new Date().toISOString()
      })
    });
    ledState = next;
    renderLed();
    showToast(next.is_on ? `${next.color.toUpperCase()} LED command sent` : "LED OFF command sent");
  } catch (error) {
    showToast(error.message);
  } finally {
    busy = false;
    renderLed();
  }
}

$("led-toggle").addEventListener("click", () => {
  saveLed({ ...ledState, is_on: !ledState.is_on });
});
$("blue-button").addEventListener("click", () => {
  saveLed({ is_on: true, color: "blue" });
});
$("green-button").addEventListener("click", () => {
  saveLed({ is_on: true, color: "green" });
});

if (!configured()) {
  setConnection(false, "ADD SUPABASE KEY");
  $("temperature-status").textContent = "Waiting for Supabase key";
  $("humidity-status").textContent = "Waiting for Supabase key";
  $("led-description").textContent = "Add the public Supabase key to app.js to activate controls.";
  $("led-toggle").disabled = true;
  $("last-updated").textContent = "NOT CONNECTED";
} else {
  async function refresh() {
    try {
      await Promise.all([loadSensor(), loadLed()]);
      setConnection(true, "SUPABASE CONNECTED");
    } catch (error) {
      setConnection(false, "CONNECTION ERROR");
      console.error(error);
      $("temperature-status").textContent = "Cannot retrieve sensor data";
      $("humidity-status").textContent = "Cannot retrieve sensor data";
    }
  }
  refresh();
  setInterval(refresh, 3000);
}
renderLed();
