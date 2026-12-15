
const API_URL = "https://bitcoin-miner-api.onrender.com";

const token = sessionStorage.getItem("bitcoinMinerToken");

const message = document.getElementById("message");

function showMessage(text) {
  message.textContent = text;
}

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString();
}

function addRecord(container, title, details) {
  const record = document.createElement("div");
  record.className = "record";

  const heading = document.createElement("strong");
  heading.textContent = title;

  const description = document.createElement("div");
  description.className = "muted";
  description.textContent = details;

  record.append(heading, description);
  container.appendChild(record);
}

async function loadDashboard() {
  if (!token) {
    window.location.replace("index.html");
    return;
  }

  try {
    showMessage("Loading your account...");

    const response = await fetch(`${API_URL}/api/dashboard`, {
      method: "GET",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      }
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      if (response.status === 401 || response.status === 403) {
        sessionStorage.removeItem("bitcoinMinerToken");
        window.location.replace("index.html");
        return;
      }

      throw new Error(data.message || "Unable to load dashboard.");
    }

    document.getElementById("customerName").textContent =
      data.user.full_name || "Miner";

    document.getElementById("customerEmail").textContent =
      data.user.email || "";

    const stats = data.statistics || {};

    document.getElementById("balance").textContent =
      `${Number(stats.simulated_balance || 0).toFixed(12)} BTC`;

    document.getElementById("totalSessions").textContent =
      stats.total_sessions ?? 0;

    document.getElementById("activeSessions").textContent =
      stats.running_sessions ?? 0;

    document.getElementById("earningsRecords").textContent =
      stats.earnings_records ?? 0;

    const latest = document.getElementById("latestSession");
    latest.textContent = "";

    if (data.current_session) {
      const session = data.current_session;

      addRecord(
        latest,
        `Session #${session.id} — ${session.status}`,
        `Started: ${formatDate(session.started_at)}`
      );
    } else {
      latest.textContent = "No mining session recorded yet.";
    }

    const sessions = document.getElementById("recentSessions");
    sessions.textContent = "";

    if (data.recent_sessions?.length) {
      data.recent_sessions.forEach(session => {
        addRecord(
          sessions,
          `Session #${session.id} — ${session.status}`,
          `Created: ${formatDate(session.created_at)}`
        );
      });
    } else {
      sessions.textContent = "No sessions available yet.";
    }

    const earnings = document.getElementById("recentEarnings");
    earnings.textContent = "";

    if (data.recent_earnings?.length) {
      data.recent_earnings.forEach(entry => {
        addRecord(
          earnings,
          `${Number(entry.simulated_btc).toFixed(12)} BTC`,
          `Recorded: ${formatDate(entry.recorded_at)}`
        );
      });
    } else {
      earnings.textContent = "No earnings records available yet.";
    }

    showMessage("Your account dashboard is ready.");

  } catch (error) {
    console.error("Dashboard error:", error);
    showMessage(error.message || "Could not load your account.");
  }
}

document.getElementById("logoutButton").addEventListener("click", () => {
  sessionStorage.removeItem("bitcoinMinerToken");
  window.location.replace("index.html");
});

loadDashboard();
