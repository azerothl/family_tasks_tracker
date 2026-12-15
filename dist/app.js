const STORAGE_KEY = "mission-maison-v1";
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const DEFAULT_TASKS = [
  ["Matin", "Se lever tout seul", 1],
  ["Matin", "Prendre le petit déjeuner seul", 1],
  ["Matin", "Faire le lit seul", 1],
  ["Matin", "Se laver et se brosser les dents", 1],
  ["Matin", "S'habiller seul", 1],
  ["Matin", "Défaire le lave-vaisselle et ranger les couverts", 2],
  ["Matin", "Ramasser le linge sec", 2],
  ["Matin", "Étaler le linge mouillé", 3],
  ["Soir", "Faire les devoirs", 3],
  ["Soir", "Ranger la chambre", 3],
  ["Soir", "Ranger la véranda", 2],
  ["Soir", "Mettre la table", 2],
  ["Soir", "Dîner", 1],
  ["Soir", "Se laver et se brosser les dents", 1],
  ["Soir", "Se coucher à l'heure (21 h)", 2],
].map(([category, name, points], index) => ({ id: `task-${index + 1}`, category, name, points }));
const DEFAULT_REWARDS = [
  ["Soirée pyjama", 20],
  ["Inviter un copain après l'école", 25],
  ["Temps de Switch", 15],
  ["Récompense personnalisée", 30],
].map(([name, points], index) => ({ id: `reward-${index + 1}`, name, points }));

let state = loadState();
let weekOffset = 0;
let settingsDraft = null;
const $ = (selector) => document.querySelector(selector);

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.children?.length === 2 && Array.isArray(saved.tasks) && Array.isArray(saved.rewards) && saved.entries) return saved;
  } catch (error) { console.warn("Impossible de charger les données locales", error); }
  return {
    children: [{ id: "child-1", name: "Enfant 1" }, { id: "child-2", name: "Enfant 2" }],
    tasks: DEFAULT_TASKS,
    rewards: DEFAULT_REWARDS,
    entries: {},
  };
}

function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function uid(prefix) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function dateOnly(date) { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }
function mondayOf(date) { const d = dateOnly(date); const day = d.getDay() || 7; d.setDate(d.getDate() - day + 1); return d; }
function weekKey() { const d = mondayOf(new Date()); d.setDate(d.getDate() + weekOffset * 7); return d.toISOString().slice(0, 10); }
function weekDays() { const start = mondayOf(new Date()); start.setDate(start.getDate() + weekOffset * 7); return DAYS.map((_, index) => { const d = new Date(start); d.setDate(start.getDate() + index); return d; }); }
function formatDate(date, options = { day: "numeric", month: "short" }) { return new Intl.DateTimeFormat("fr-FR", options).format(date); }
function rangeLabel(days) { return `${formatDate(days[0])} – ${formatDate(days[6], { day: "numeric", month: "long", year: "numeric" })}`; }
function entriesFor(childId) { const key = weekKey(); state.entries[key] ||= {}; state.entries[key][childId] ||= {}; return state.entries[key][childId]; }
function childTotal(childId) { const entries = entriesFor(childId); return state.tasks.reduce((sum, task) => sum + (entries[task.id] || []).reduce((n, done) => n + (done ? task.points : 0), 0), 0); }
function dayTotal(childId, dayIndex) { const entries = entriesFor(childId); return state.tasks.reduce((sum, task) => sum + (entries[task.id]?.[dayIndex] ? task.points : 0), 0); }
function initials(name) { return (name.trim().split(/\s+/).map((part) => part[0]).join("") || "?").slice(0, 2).toUpperCase(); }

function render() {
  const days = weekDays();
  $("#weekTitle").textContent = weekOffset === 0 ? "Cette semaine" : weekOffset < 0 ? "Semaine précédente" : "Semaine suivante";
  $("#weekRange").textContent = rangeLabel(days);
  renderSummary();
  $("#childrenGrid").innerHTML = state.children.map((child) => renderChild(child, days)).join("");
}

function renderSummary() {
  $("#summaryStrip").innerHTML = state.children.map((child) => {
    const total = childTotal(child.id);
    const max = state.tasks.reduce((sum, task) => sum + task.points * 7, 0);
    return `<article class="summary-card"><div><div class="summary-name">${escapeHtml(child.name)}</div><div class="summary-detail">${Math.round((total / Math.max(max, 1)) * 100)} % du maximum hebdomadaire</div></div><div><span class="summary-value">${total}</span><span class="summary-unit">pts</span></div></article>`;
  }).join("");
}

function renderChild(child, days) {
  const entries = entriesFor(child.id);
  const total = childTotal(child.id);
  const categories = [...new Set(state.tasks.map((task) => task.category))];
  let rows = "";
  for (const category of categories) {
    rows += `<div class="category-row">${escapeHtml(category)}</div>`;
    rows += state.tasks.filter((task) => task.category === category).map((task) => {
      const done = entries[task.id] || [];
      return `<div class="task-row"><div class="task-label"><strong>${escapeHtml(task.name)}</strong><div class="task-meta">${task.points} point${task.points > 1 ? "s" : ""}</div></div>${DAYS.map((day, dayIndex) => `<button type="button" class="task-button ${done[dayIndex] ? "done" : ""}" data-child="${child.id}" data-task="${task.id}" data-day="${dayIndex}" aria-label="${escapeHtml(task.name)}, ${day}" aria-pressed="${Boolean(done[dayIndex])}">${done[dayIndex] ? "✓" : ""}</button>`).join("")}<div class="task-points">${done.filter(Boolean).length * task.points}</div></div>`;
    }).join("");
  }
  const daily = DAYS.map((_, index) => dayTotal(child.id, index)).reduce((sum, value) => sum + value, 0);
  return `<article class="child-card"><header class="child-header"><div class="child-name"><div class="avatar" aria-hidden="true">${escapeHtml(initials(child.name))}</div><h3>${escapeHtml(child.name)}</h3></div><div class="child-total"><strong>${total}</strong><span>points cette semaine</span></div></header><p class="task-scroll-hint">Fais défiler le tableau pour voir tous les jours.</p><div class="task-table" tabindex="0" role="region" aria-label="Tâches de ${escapeAttr(child.name)}"><div class="day-head"><div class="task-label">Tâche</div>${DAYS.map((day) => `<div>${day}</div>`).join("")}<div>Total</div></div>${rows || '<p class="task-empty">Aucune tâche. Ajoute-en depuis les réglages.</p>'}<div class="daily-total"><span>Progression de la semaine</span><strong>${daily} points</strong></div></div><div class="rewards"><div class="rewards-heading"><h4>Récompenses</h4><span>selon le total</span></div>${state.rewards.map((reward) => `<div class="reward"><div>${escapeHtml(reward.name)}<small>${reward.points} points requis</small></div><span class="reward-status ${total >= reward.points ? "unlocked" : ""}">${total >= reward.points ? "Débloquée" : `Encore ${reward.points - total} pts`}</span></div>`).join("")}</div></article>`;
}

function toggleTask(event) {
  const button = event.target.closest(".task-button");
  if (!button) return;
  const { child, task, day } = button.dataset;
  const childIndex = state.children.findIndex((item) => item.id === child);
  const taskConfig = state.tasks.find((item) => item.id === task);
  if (childIndex === -1 || !taskConfig) return;

  const entries = entriesFor(child);
  const days = (entries[task] ||= []);
  const done = (days[Number(day)] = !days[Number(day)]);
  saveState();

  button.classList.toggle("done", done);
  button.setAttribute("aria-pressed", String(done));
  button.textContent = done ? "✓" : "";
  button.closest(".task-row").querySelector(".task-points").textContent =
    String(days.filter(Boolean).length * taskConfig.points);

  const total = childTotal(child);
  const maximum = state.tasks.reduce((sum, item) => sum + item.points * 7, 0);
  const summary = $("#summaryStrip").children[childIndex];
  summary.querySelector(".summary-value").textContent = String(total);
  summary.querySelector(".summary-detail").textContent =
    `${Math.round((total / Math.max(maximum, 1)) * 100)} % du maximum hebdomadaire`;
  const card = button.closest(".child-card");
  card.querySelector(".child-total strong").textContent = String(total);
  card.querySelector(".daily-total strong").textContent = `${total} points`;
  card.querySelectorAll(".reward-status").forEach((badge, index) => {
    const points = state.rewards[index].points;
    badge.classList.toggle("unlocked", total >= points);
    badge.textContent = total >= points ? "Débloquée" : `Encore ${points - total} pts`;
  });
}

function openSettings() {
  const { children, tasks, rewards } = state;
  settingsDraft = structuredClone({ children, tasks, rewards });
  renderSettings();
  $("#settingsDialog").showModal();
}

function renderSettings() {
  $("#nameFields").innerHTML = settingsDraft.children.map((child) => `<div class="field"><label for="name-${child.id}">${escapeHtml(child.name)}</label><input id="name-${child.id}" data-child-name="${child.id}" value="${escapeAttr(child.name)}" /></div>`).join("");
  $("#taskEditor").innerHTML = settingsDraft.tasks.map((task) => `<div class="editor-row"><select data-task-category="${task.id}" aria-label="Moment de la tâche"><option ${task.category === "Matin" ? "selected" : ""}>Matin</option><option ${task.category === "Soir" ? "selected" : ""}>Soir</option></select><input data-task-name="${task.id}" value="${escapeAttr(task.name)}" aria-label="Nom de la tâche" /><input data-task-points="${task.id}" type="number" min="0" max="99" value="${task.points}" aria-label="Points" /><button class="remove-row" type="button" data-remove-task="${task.id}" aria-label="Supprimer la tâche">×</button></div>`).join("");
  $("#rewardEditor").innerHTML = settingsDraft.rewards.map((reward) => `<div class="editor-row reward-edit"><input data-reward-name="${reward.id}" value="${escapeAttr(reward.name)}" aria-label="Nom de la récompense" /><input data-reward-points="${reward.id}" type="number" min="0" max="999" value="${reward.points}" aria-label="Points requis" /><button class="remove-row" type="button" data-remove-reward="${reward.id}" aria-label="Supprimer la récompense">×</button></div>`).join("");
  document.querySelectorAll("[data-remove-task]").forEach((button) => button.addEventListener("click", () => removeSetting("tasks", button.dataset.removeTask, "#addTask")));
  document.querySelectorAll("[data-remove-reward]").forEach((button) => button.addEventListener("click", () => removeSetting("rewards", button.dataset.removeReward, "#addReward")));
}

function readSettingsDraft() {
  document.querySelectorAll("[data-child-name]").forEach((input) => { const child = settingsDraft.children.find((item) => item.id === input.dataset.childName); if (child) child.name = input.value.trim() || child.name; });
  settingsDraft.tasks.forEach((task) => { task.category = document.querySelector(`[data-task-category="${task.id}"]`)?.value || task.category; task.name = document.querySelector(`[data-task-name="${task.id}"]`)?.value.trim() || task.name; task.points = Math.max(0, Number(document.querySelector(`[data-task-points="${task.id}"]`)?.value || task.points)); });
  settingsDraft.rewards.forEach((reward) => { reward.name = document.querySelector(`[data-reward-name="${reward.id}"]`)?.value.trim() || reward.name; reward.points = Math.max(0, Number(document.querySelector(`[data-reward-points="${reward.id}"]`)?.value || reward.points)); });
}

function saveSettings() {
  readSettingsDraft();
  state = { ...state, ...settingsDraft };
  saveState(); render(); toast("Réglages enregistrés");
}

function removeSetting(collection, id, focusTarget) {
  readSettingsDraft();
  settingsDraft[collection] = settingsDraft[collection].filter((item) => item.id !== id);
  renderSettings();
  $(focusTarget).focus();
}

function addTask() {
  readSettingsDraft();
  const id = uid("task");
  settingsDraft.tasks.push({ id, category: "Soir", name: "Nouvelle tâche", points: 1 });
  renderSettings();
  $(`[data-task-name="${id}"]`).select();
}
function addReward() {
  readSettingsDraft();
  const id = uid("reward");
  settingsDraft.rewards.push({ id, name: "Nouvelle récompense", points: 10 });
  renderSettings();
  $(`[data-reward-name="${id}"]`).select();
}
function resetWeek() { if (!confirm("Effacer les validations de cette semaine pour les deux enfants ?")) return; delete state.entries[weekKey()]; saveState(); render(); toast("Semaine réinitialisée"); }
function toast(message) { const element = $("#toast"); element.textContent = message; element.classList.add("show"); setTimeout(() => element.classList.remove("show"), 1800); }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char])); }
function escapeAttr(value) { return escapeHtml(value).replace(/`/g, "&#96;"); }

$("#childrenGrid").addEventListener("click", toggleTask);
$("#settingsDialog").addEventListener("close", () => { settingsDraft = null; });
$("#previousWeek").addEventListener("click", () => { weekOffset -= 1; render(); });
$("#nextWeek").addEventListener("click", () => { weekOffset += 1; render(); });
$("#currentWeek").addEventListener("click", () => { weekOffset = 0; render(); });
$("#settingsButton").addEventListener("click", openSettings);
$("#addTask").addEventListener("click", addTask);
$("#addReward").addEventListener("click", addReward);
$("#resetWeek").addEventListener("click", resetWeek);
$("#settingsForm").addEventListener("submit", (event) => { if (event.submitter?.id === "saveSettings") saveSettings(); });
render();
