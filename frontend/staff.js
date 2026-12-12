const requestHeaders = { "Content-Type": "application/json", "x-fastlend-request": "1" };
const loginPanel = document.querySelector("#loginPanel");
const dashboard = document.querySelector("#dashboard");
const loginMessage = document.querySelector("#loginMessage");
const queueMessage = document.querySelector("#queueMessage");
const applications = document.querySelector("#applications");
async function api(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
function showDashboard(staff) {
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  document.querySelector("#staffIdentity").textContent = staff.email + " · " + staff.role;
  loadApplications();
}
function showLogin() {
  dashboard.classList.add("hidden");
  loginPanel.classList.remove("hidden");
}
async function loadApplications() {
  queueMessage.textContent = "Loading review queue…";
  applications.replaceChildren();
  try {
    const data = await api("/api/staff/applications");
    queueMessage.textContent = data.applications.length ? data.applications.length + " recent applications" : "No applications are currently in the queue.";
    for (const item of data.applications) {
      const row = document.createElement("div"); row.className = "app-row";
      const details = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = item.full_name + " · KES " + Number(item.requested_amount_kes).toLocaleString("en-KE");
      const meta = document.createElement("small");
      meta.textContent = item.phone_e164 + " · " + item.requested_term_days + " days · " + item.status + " · " + new Date(item.created_at).toLocaleString();
      details.append(title, meta); row.append(details);
      if (item.status === "submitted") {
        const button = document.createElement("button"); button.className = "review-btn"; button.textContent = "Start review";
        button.addEventListener("click", async () => {
          button.disabled = true;
          try { await api("/api/staff/applications/" + encodeURIComponent(item.id) + "/review", { method: "PATCH", headers: requestHeaders, body: "{}" }); await loadApplications(); }
          catch (error) { queueMessage.textContent = error.message; button.disabled = false; }
        });
        row.append(button);
      }
      applications.append(row);
    }
  } catch (error) { queueMessage.textContent = error.message; }
}
document.querySelector("#loginForm").addEventListener("submit", async event => {
  event.preventDefault(); loginMessage.textContent = "Verifying…";
  const body = {
    email: document.querySelector("#email").value,
    password: document.querySelector("#password").value,
    otp: document.querySelector("#otp").value
  };
  try {
    const data = await api("/api/staff/login", { method: "POST", headers: requestHeaders, body: JSON.stringify(body) });
    document.querySelector("#password").value = "";
    document.querySelector("#otp").value = "";
    showDashboard(data.staff);
  } catch (error) { loginMessage.textContent = error.message; }
});
document.querySelector("#logoutBtn").addEventListener("click", async () => {
  try { await api("/api/staff/logout", { method: "POST", headers: requestHeaders, body: "{}" }); }
  finally { showLogin(); }
});
api("/api/staff/me").then(data => showDashboard(data.staff)).catch(() => showLogin());
