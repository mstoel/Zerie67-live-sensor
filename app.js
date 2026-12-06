// ZERIE67 SMART ROOM — Supabase live dashboard
// Browser-safe publishable key only. Never use a service_role key here.
const SUPABASE_URL = "https://tqqtvxeiceqonsmaakup.supabase.co";
const SUPABASE_KEY = window.SUPABASE_ANON_KEY || "sb_publishable_cSZwH1ucuZ0GPRnZ42YcBA_e63vLcK3";
const REST = `${SUPABASE_URL}/rest/v1`;
const $ = (id) => document.getElementById(id);
let ledState = { is_on: false, color: "OFF" };
let busy = false;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}
function connection(online, label) {
  $("connection").classList.toggle("online", online);
  $("connection-label").textContent = label;
}
function apiHeaders(extra = {}) {
  return { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
    "Content-Type": "application/json", ...extra };
}
async function api(path, options = {}) {
  const response = await fetch(`${REST}/${path}`, {
    ...options, headers: apiHeaders(options.headers || {})
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  if (response.status === 204) return null;
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
function renderLed() {
  const on = Boolean(ledState.is_on);
  const colour = String(ledState.color || "OFF").toUpperCase();
  const toggle = $("led-toggle");
  toggle.disabled = busy;
  toggle.style.opacity = busy ? "0.55" : "1";
  toggle.classList.toggle("on", on);
  toggle.setAttribute("aria-pressed", String(on));
  toggle.querySelector("b").textContent = on ? "ON" : "OFF";
  $("bulb-wrap").classList.toggle("on", on);
  const colours = { RED: "#ff7187", GREEN: "#54e0b0", BLUE: "#678aff" };
  $("bulb").style.color = on ? (colours[colour] || "#49d9f5") : "#64728a";
  $("led-title").textContent = on ? `Light is on · ${colour}` : "Light is off";
  $("led-description").textContent = "ESP32 RGB LED · remote control";
  $("led-state").textContent = on ? `ON · ${colour}` : "OFF";
  for (const c of ["red", "green", "blue"]) {
    const b = $(c + "-button");
    if (b) {
      b.style.outline = colour === c.toUpperCase() ? "2px solid currentColor" : "none";
      b.disabled = busy;
      b.style.opacity = busy ? "0.55" : "1";
    }
  }
}
async function loadSensor() {
  const rows = await api("sensor_data?select=temperature,humidity,created_at&order=created_at.desc&limit=1");
  if (!rows || rows.length === 0) {
    $("temperature-status").textContent = "Waiting for first ESP32 reading";
    $("humidity-status").textContent = "Waiting for first ESP32 reading";
    $("last-updated").textContent = "NO SENSOR DATA YET";
    return;
  }
  const r = rows[0];
  $("temperature").textContent = Number(r.temperature).toFixed(1);
  $("humidity").textContent = Number(r.humidity).toFixed(1);
  const d = new Date(r.created_at);
  const age = Math.max(0, Math.round((Date.now() - d.getTime()) / 1000));
  const label = age <= 20 ? "LIVE · ESP32 reporting" : `Last reading ${age}s ago`;
  $("temperature-status").textContent = label;
  $("humidity-status").textContent = label;
  $("last-updated").textContent = `UPDATED ${d.toLocaleTimeString()}`;
}
async function loadLed() {
  const rows = await api("led_control?select=id,is_on,color,updated_at&id=eq.1&limit=1");
  if (rows && rows.length) {
    ledState = { is_on: rows[0].is_on, color: rows[0].color || "OFF" };
    renderLed();
  }
}
async function setLed(isOn, colour) {
  if (busy) return;
  busy = true; renderLed();
  try {
    await api("led_control?id=eq.1", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ is_on: isOn, color: isOn ? colour : "OFF",
        updated_at: new Date().toISOString() })
    });
    ledState = { is_on: isOn, color: isOn ? colour : "OFF" };
    renderLed();
    toast(isOn ? `${colour} command sent to ESP32` : "LED OFF command sent");
  } catch (e) { toast("LED update failed: " + e.message); }
  finally { busy = false; renderLed(); }
}
$("led-toggle").addEventListener("click", () =>
  setLed(!ledState.is_on, ledState.color === "OFF" ? "BLUE" : ledState.color));
for (const colour of ["RED", "GREEN", "BLUE"]) {
  const button = $(colour.toLowerCase() + "-button");
  if (button) button.addEventListener("click", () => setLed(true, colour));
}
async function refresh() {
  try {
    await Promise.all([loadSensor(), loadLed()]);
    connection(true, "SUPABASE CONNECTED");
  } catch (e) {
    connection(false, "DATA API ERROR");
    console.error("Zerie67 dashboard:", e);
    $("temperature-status").textContent = "Cannot load data — check Data API and RLS policies";
    $("humidity-status").textContent = "Cannot load data — check Data API and RLS policies";
    $("last-updated").textContent = "CONNECTION ERROR";
  }
}
renderLed();
refresh();
setInterval(refresh, 3000);
