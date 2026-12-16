// ---- Configuration ----
const API_BASE = "https://mental-health-score-2r63.onrender.com"; // change to your deployed FastAPI URL
const SCORE_MAX = 10;                     // assumed upper bound of your model's score (used only for the ring)

const $ = (s) => document.querySelector(s);
const form = $("#form"), errorBox = $("#error");
const numeric = ["age","avg_daily_usage_hours","daily_unlocks","study_hours","physical_activity_hours","sleep_hours_per_night"];
const names = [...new Set([...form.elements].filter(e => e.name).map(e => e.name))];

// Mobile menu
const burger = $(".burger"), menu = $("#menu");
burger.onclick = () => burger.setAttribute("aria-expanded", menu.classList.toggle("open"));
menu.addEventListener("click", e => { if (e.target.tagName === "A") { menu.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });

function toast(msg) {
  const t = Object.assign(document.createElement("div"), { className: "toast", textContent: msg });
  document.body.append(t); setTimeout(() => t.remove(), 3500);
}

function isFilled(name) {
  const f = form.elements[name];
  if (f instanceof RadioNodeList) return [...f].some(r => r.checked); // radio group
  return f.value.trim() !== "";                                      // input / select
}
function updateProgress() {
  const n = names.filter(isFilled).length;
  $("#bar").style.width = (n / names.length * 100) + "%";
  $("#pct").textContent = `${n} of ${names.length} answered`;
}
form.addEventListener("input", updateProgress);

function validate() {
  let bad = [];
  names.forEach(n => {
    const el = form.elements[n], first = el instanceof RadioNodeList ? el[0] : el;
    first.classList?.remove("bad");
    if (!isFilled(n)) return bad.push(n), first.classList?.add("bad");
    if (numeric.includes(n)) {
      const v = Number(el.value);
      if (v < Number(el.min) || (el.max && v > Number(el.max))) bad.push(n), el.classList.add("bad");
    }
  });
  return bad;
}

async function predict(payload) {
  const res = await fetch(`${API_BASE}/predict`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`Server returned ${res.status}`);
  return res.json(); // { predicted_mental_health_score: number }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault(); errorBox.hidden = true;
  const bad = validate();
  if (bad.length) { errorBox.textContent = "Please complete or correct the highlighted fields."; errorBox.hidden = false; return; }

  const payload = {};
  names.forEach(n => payload[n] = numeric.includes(n) ? Number(form.elements[n].value) : form.elements[n].value);

  const btn = $("#submit"); btn.disabled = true; btn.querySelector(".spin").hidden = false; btn.querySelector("b").textContent = "Analyzing…";
  try {
    const data = await predict(payload);
    showResult(data.predicted_mental_health_score, payload);
  } catch (err) {
    errorBox.textContent = err instanceof TypeError
      ? "Can't reach the prediction server. Check that the backend is running and API_BASE in script.js is correct."
      : "The prediction failed (" + err.message + "). Please check your answers and try again.";
    errorBox.hidden = false; toast("Something went wrong");
  } finally {
    btn.disabled = false; btn.querySelector(".spin").hidden = true; btn.querySelector("b").textContent = "Submit Assessment";
  }
});

function showResult(score, p) {
  $("#results").hidden = false;
  $("#score").textContent = score.toFixed(1); $("#outof").textContent = `of ${SCORE_MAX}`;
  $("#explain").textContent = "This is an estimate based on patterns in survey data, not a diagnosis. Treat it as a prompt for reflection, and speak to a qualified professional if you're struggling.";
  const tips = [];
  if (p.sleep_hours_per_night < 7) tips.push("Your sleep is under 7 hours. A consistent bedtime can help.");
  if (p.physical_activity_hours < 1) tips.push("Try a short daily walk or any activity you enjoy.");
  if (p.avg_daily_usage_hours > 5) tips.push("Consider screen-free periods, such as the hour before bed.");
  if (["High","Very High"].includes(p.stress_level)) tips.push("Talk with someone you trust about what is stressing you.");
  if (!tips.length) tips.push("Keep up your routines: regular sleep, movement and time offline.");
  $("#tips").innerHTML = tips.map(t => `<li>${t}</li>`).join("");
  const arc = $("#arc"); arc.style.strokeDashoffset = 326.7;
  requestAnimationFrame(() => requestAnimationFrame(() => arc.style.strokeDashoffset = 326.7 * (1 - Math.min(score / SCORE_MAX, 1))));
  $("#results").scrollIntoView({ behavior: "smooth" });
}

$("#retake").onclick = () => {
  form.reset(); updateProgress(); $("#results").hidden = true;
  $("#assessment").scrollIntoView({ behavior: "smooth" });
};
updateProgress();
