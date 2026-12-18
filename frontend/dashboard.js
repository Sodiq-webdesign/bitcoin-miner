
const API_URL = "https://bitcoin-miner-api.onrender.com";
const TOKEN_KEY = "bitcoinMinerToken";
const token = sessionStorage.getItem(TOKEN_KEY);

const $ = id => document.getElementById(id);

const message = $("message");
const paymentMessage = $("paymentMessage");

function showMessage(text) {
  if (message) message.textContent = text;
}

function showPaymentMessage(text, success = false) {
  if (!paymentMessage) return;

  paymentMessage.textContent = text;
  paymentMessage.style.color = success ? "#16a34a" : "#f5d477";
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

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(API_URL + endpoint, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    if (response.status === 401) {
      sessionStorage.removeItem(TOKEN_KEY);
      window.location.replace("index.html");
    }

    throw new Error(data.message || "Request failed.");
  }

  return data;
}


// LOAD CUSTOMER DASHBOARD
async function loadDashboard() {
  if (!token) {
    window.location.replace("index.html");
    return;
  }

  try {
    showMessage("Loading your account...");

    const data = await apiRequest("/api/dashboard");

    $("customerName").textContent =
      data.user.full_name || "Miner";

    $("customerEmail").textContent =
      data.user.email || "";

    const stats = data.statistics || {};

    $("balance").textContent =
      `${Number(stats.simulated_balance || 0).toFixed(12)} BTC`;

    $("totalSessions").textContent =
      stats.total_sessions ?? 0;

    $("activeSessions").textContent =
      stats.running_sessions ?? 0;

    $("earningsRecords").textContent =
      stats.earnings_records ?? 0;

    const latest = $("latestSession");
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

    const sessions = $("recentSessions");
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

    const earnings = $("recentEarnings");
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
    showMessage(error.message);
  }
}


// LOAD RECEIVING WALLET
async function loadReceivingWallet() {
  const addressElement = $("receivingAddress");

  if (!addressElement) return;

  try {
    const data = await apiRequest("/api/payments/wallet");

    addressElement.textContent = data.receiving_address;

  } catch (error) {
    addressElement.textContent = "Unable to load wallet address.";
    showPaymentMessage(error.message);
  }
}


// COPY WALLET ADDRESS
const copyWalletButton = $("copyWalletButton");

if (copyWalletButton) {
  copyWalletButton.addEventListener("click", async () => {
    const address = $("receivingAddress")?.textContent.trim();

    if (!address || !address.startsWith("bc1")) {
      showPaymentMessage("Receiving wallet address is unavailable.");
      return;
    }

    try {
      await navigator.clipboard.writeText(address);
      showPaymentMessage("Bitcoin address copied successfully.", true);

    } catch (error) {
      showPaymentMessage(
        "Copy failed. Please select and copy the wallet address manually."
      );
    }
  });
}


// FORMAT SATOSHIS AS BTC
function satsToBTC(value) {
  try {
    const sats = BigInt(value);
    const whole = sats / 100000000n;
    const fraction = (sats % 100000000n)
      .toString()
      .padStart(8, "0");

    return `${whole}.${fraction} BTC`;

  } catch {
    return "Invalid amount";
  }
}


// LOAD PAYMENT HISTORY
async function loadPaymentHistory() {
  const container = $("paymentHistory");

  if (!container) return;

  container.textContent = "Loading payment records...";

  try {
    const data = await apiRequest("/api/payments");

    container.textContent = "";

    if (!data.payments?.length) {
      container.textContent = "No payment submissions yet.";
      return;
    }

    data.payments.forEach(payment => {
      const record = document.createElement("div");
      record.className = "record";

      const heading = document.createElement("strong");
      heading.textContent = satsToBTC(payment.amount_sats);

      const status = document.createElement("p");
      status.textContent =
        `Status: ${String(payment.status).toUpperCase()}`;

      const txid = document.createElement("p");
      txid.className = "muted";
      txid.style.overflowWrap = "anywhere";
      txid.textContent = `TXID: ${payment.txid}`;

      const date = document.createElement("p");
      date.className = "muted";
      date.textContent =
        `Submitted: ${formatDate(payment.submitted_at)}`;

      record.append(heading, status, txid, date);

      if (payment.verification_note) {
        const note = document.createElement("p");
        note.className = "muted";
        note.textContent = `Admin note: ${payment.verification_note}`;
        record.appendChild(note);
      }

      container.appendChild(record);
    });

  } catch (error) {
    container.textContent = error.message;
  }
}


// SUBMIT BITCOIN PAYMENT
const paymentForm = $("paymentForm");

if (paymentForm) {
  paymentForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = $("submitPaymentButton");
    const amount = $("paymentAmount").value.trim();
    const txid = $("paymentTxid").value.trim();

    if (!/^(0|[1-9]\d*)(\.\d{1,8})?$/.test(amount)) {
      showPaymentMessage("Enter a valid BTC amount.");
      return;
    }

    if (!/^[a-fA-F0-9]{64}$/.test(txid)) {
      showPaymentMessage("Enter a valid 64-character transaction ID.");
      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Submitting...";
    }

    try {
      const result = await apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          amount_btc: amount,
          txid: txid
        })
      });

      paymentForm.reset();

      showPaymentMessage(
        result.message || "Payment submitted for verification.",
        true
      );

      await loadPaymentHistory();

    } catch (error) {
      showPaymentMessage(error.message);

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Submit Payment";
      }
    }
  });
}


// LOGOUT
const logoutButton = $("logoutButton");

if (logoutButton) {
  logoutButton.addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    window.location.replace("index.html");
  });
}


// INITIALIZE DASHBOARD
loadDashboard();
loadReceivingWallet();
loadPaymentHistory();
