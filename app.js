// Zerie 67 — DEMO MODE.
// These are example values for checking the dashboard layout and LED switch.
// They are NOT readings from the ESP32 and the switch does NOT control a physical LED.
const $ = id => document.getElementById(id);

function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => el.classList.remove("show"), 2600);
}

// Clearly identify all sample values as demo data.
$("connection").classList.add("online");
$("connection-label").textContent = "DEMO MODE";
$("temperature").textContent = "27.5";
$("humidity").textContent = "48.8";
$("temperature-status").textContent = "Demo reading · not live";
$("humidity-status").textContent = "Demo reading · not live";
$("last-updated").textContent = "DEMO DATA ONLY";

let ledOn = false;
const ledButton = $("led-toggle");
ledButton.disabled = false;

function renderLed() {
  ledButton.classList.toggle("on", ledOn);
  ledButton.setAttribute("aria-pressed", String(ledOn));
  ledButton.querySelector("b").textContent = ledOn ? "ON" : "OFF";
  $("bulb-wrap").classList.toggle("on", ledOn);
  $("led-title").textContent = ledOn ? "Light is on" : "Light is off";
  $("led-description").textContent = ledOn
    ? "Demo switch only — physical LED is not connected."
    : "Demo switch only — physical LED is not connected.";
  $("led-indicator").classList.toggle("active", ledOn);
  $("led-state").textContent = ledOn ? "ON · DEMO" : "OFF · DEMO";
}

ledButton.addEventListener("click", () => {
  ledOn = !ledOn;
  renderLed();
  showToast(ledOn
    ? "Demo LED switched ON. Physical LED is not affected."
    : "Demo LED switched OFF. Physical LED is not affected.");
});

renderLed();
