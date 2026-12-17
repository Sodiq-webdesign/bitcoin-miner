
document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "https://bitcoin-miner-api.onrender.com";
  const TOKEN_KEY = "bitcoinMinerToken";

  const token = sessionStorage.getItem(TOKEN_KEY);

  const $ = id => document.getElementById(id);

  const message = $("message");
  const adminContent = $("adminContent");
  const customerList = $("customerList");
  const searchInput = $("customerSearch");

  let customers = [];
  let busy = false;

  function showMessage(text) {
    message.textContent = text;
  }

  function formatBTC(value) {
    const amount = Number(value || 0);

    return Number.isFinite(amount)
      ? `${amount.toFixed(12)} BTC`
      : "0.000000000000 BTC";
  }

  function createDetail(label, value) {
    const wrapper = document.createElement("div");
    wrapper.className = "detail";

    const heading = document.createElement("strong");
    heading.textContent = label;

    const content = document.createElement("span");
    content.textContent =
      value === null || value === undefined || value === ""
        ? "Not provided"
        : String(value);

    wrapper.append(heading, content);

    return wrapper;
  }

  async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {})
      }
    });

    const data = await response.json();

    if (response.status === 401) {
      sessionStorage.removeItem(TOKEN_KEY);
      window.location.replace("index.html");
      throw new Error("Your login session has expired.");
    }

    if (response.status === 403) {
      throw new Error("Administrator access denied.");
    }

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Request failed.");
    }

    return data;
  }

  function updateStatistics() {
    $("totalCustomers").textContent = customers.length;

    const active = customers.reduce(
      (total, customer) =>
        total + Number(customer.running_sessions || 0),
      0
    );

    const balance = customers.reduce(
      (total, customer) =>
        total + Number(customer.simulated_balance || 0),
      0
    );

    $("activeSessions").textContent = active;
    $("totalSimulatedBTC").textContent = formatBTC(balance);
  }

  function renderCustomers() {
    customerList.textContent = "";

    const query = searchInput.value.trim().toLowerCase();

    const filtered = customers.filter(customer => {
      const searchable = [
        customer.full_name,
        customer.email,
        customer.phone_number
      ].join(" ").toLowerCase();

      return searchable.includes(query);
    });

    if (filtered.length === 0) {
      customerList.textContent = "No matching customers found.";
      return;
    }

    filtered.forEach(customer => {
      const card = document.createElement("article");
      card.className = "customer";

      const top = document.createElement("div");
      top.className = "customer-top";

      const heading = document.createElement("div");

      const name = document.createElement("h3");
      name.textContent = customer.full_name || "Unnamed customer";

      const email = document.createElement("p");
      email.className = "muted";
      email.textContent = customer.email || "";

      heading.append(name, email);

      const status = document.createElement("span");
      status.className = "status";

      const running = Number(customer.running_sessions || 0) > 0;

      status.textContent = running
        ? "Simulator: Running"
        : "Simulator: Stopped";

      top.append(heading, status);

      const details = document.createElement("div");
      details.className = "customer-details";

      details.append(
        createDetail("CUSTOMER ID", customer.id),
        createDetail("PHONE NUMBER", customer.phone_number),
        createDetail("GENDER", customer.gender),
        createDetail("PUBLIC BTC ADDRESS", customer.bitcoin_wallet_address),
        createDetail("TOTAL SESSIONS", customer.total_sessions),
        createDetail("ACTIVE SESSIONS", customer.running_sessions),
        createDetail("SIMULATED BALANCE", formatBTC(customer.simulated_balance)),
        createDetail(
          "REGISTRATION DATE",
          customer.created_at
            ? new Date(customer.created_at).toLocaleDateString()
            : "Not available"
        )
      );

      const actions = document.createElement("div");
      actions.className = "actions";

      const startButton = document.createElement("button");
      startButton.className = "btn start";
      startButton.textContent = "Start Simulator";
      startButton.disabled = running || busy;

      startButton.addEventListener("click", () => {
        controlSession(customer.id, "start");
      });

      const stopButton = document.createElement("button");
      stopButton.className = "btn stop";
      stopButton.textContent = "Stop Simulator";
      stopButton.disabled = !running || busy;

      stopButton.addEventListener("click", () => {
        controlSession(customer.id, "stop");
      });

      actions.append(startButton, stopButton);

      card.append(top, details, actions);

      customerList.appendChild(card);
    });
  }

  async function loadCustomers() {
    if (!token) {
      window.location.replace("index.html");
      return;
    }

    try {
      showMessage("Loading administrator dashboard...");

      const data = await apiRequest("/api/admin/customers");

      customers = Array.isArray(data.customers)
        ? data.customers
        : [];

      updateStatistics();
      renderCustomers();

      adminContent.hidden = false;

      showMessage("Administrator dashboard ready.");

    } catch (error) {
      console.error("Admin dashboard error:", error);

      adminContent.hidden = true;

      showMessage(error.message || "Unable to load administrator dashboard.");
    }
  }

  async function controlSession(customerId, action) {
    if (busy) return;

    const actionText = action === "start" ? "start" : "stop";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} this customer's simulated mining session?`
    );

    if (!confirmed) return;

    busy = true;
    showMessage(`Processing ${actionText} request...`);

    try {
      const data = await apiRequest(
        `/api/admin/customers/${customerId}/${action}`,
        { method: "POST" }
      );

      showMessage(data.message || "Simulator updated successfully.");

      await loadCustomers();

    } catch (error) {
      console.error("Session control error:", error);
      showMessage(error.message || "Unable to update simulator.");

    } finally {
      busy = false;
      renderCustomers();
    }
  }

  searchInput.addEventListener("input", renderCustomers);

  $("refreshButton").addEventListener("click", loadCustomers);

  $("logoutButton").addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    window.location.replace("index.html");
  });

  loadCustomers();
});
