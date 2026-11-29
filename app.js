// Zerie 67 — minimal sensor and LED dashboard.
// Supabase credentials and schema will be connected after project access is available.
const SUPABASE_URL = "https://tqqtvxeiceqonsmaakup.supabase.co";
const $ = id => document.getElementById(id);

function setConnection(online, message) {
  const el = $("connection");
  el.classList.toggle("online", online);
  $("connection-label").textContent = message;
}
function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => el.classList.remove("show"), 2600);
}

// Do not display invented/demo values. Keep sensor fields blank until real data is received.
setConnection(false, "SUPABASE NOT CONNECTED");
$("last-updated").textContent = "WAITING FOR SENSOR DATA";
$("led-toggle").addEventListener("click", () => {
  showToast("LED controller is not connected yet.");
});

// A connection check makes an unavailable backend explicit rather than silently showing fake data.
fetch(SUPABASE_URL + "/rest/v1/", { method: "GET" })
  .then(() => setConnection(true, "SUPABASE REACHABLE"))
  .catch(() => setConnection(false, "SUPABASE NOT CONNECTED"));
