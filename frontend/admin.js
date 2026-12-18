
document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "https://bitcoin-miner-api.onrender.com";
  const TOKEN_KEY = "bitcoinMinerToken";

  const token = sessionStorage.getItem(TOKEN_KEY);

  const $ = id => document.getElementById(id);

  const message = $("message");
  const adminContent = $("adminContent");
  const customerList = $("customerList");
  const searchInput = $("customerSearch");
  const paymentList = $("paymentList");
  const paymentMessage = $("paymentMessage");

  let customers = [];
  let payments = [];
  let busy = false;
  let paymentBusy = false;

  function showMessage(text) {
    message.textContent = text;
  }

  function showPaymentMessage(text) {
    paymentMessage.textContent = text;
  }

  function formatBTC(value) {
    const amount = Number(value || 0);

    return Number.isFinite(amount)
      ? `${amount.toFixed(12)} BTC`
      : "0.000000000000 BTC";
  }

  function formatPaymentBTC(satoshis) {
    const amount = Number(satoshis || 0);

    if (!Number.isFinite(amount)) {
      return "Invalid amount";
    }

    return `${(amount / 100000000).toFixed(8)} BTC`;
  }

  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Not available"
      : date.toLocaleString();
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

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error("The server returned an invalid response.");
    }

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

  // CUSTOMER STATISTICS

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

  // CUSTOMER DISPLAY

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
        createDetail(
          "SIMULATED BALANCE",
          formatBTC(customer.simulated_balance)
        ),
        createDetail(
          "REGISTRATION DATE",
          formatDate(customer.created_at)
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

  // LOAD CUSTOMERS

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

      showMessage(
        error.message || "Unable to load administrator dashboard."
      );
    }
  }

  // CONTROL SIMULATOR

  async function controlSession(customerId, action) {
    if (busy) return;

    const actionText = action === "start" ? "start" : "stop";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} this customer's simulated mining session?`
    );

    if (!confirmed) return;

    busy = true;
    renderCustomers();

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

      showMessage(
        error.message || "Unable to update simulator."
      );

    } finally {
      busy = false;
      renderCustomers();
    }
  }

  // PAYMENT DISPLAY

  function renderPayments() {
    paymentList.textContent = "";

    if (payments.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "No customer payments have been submitted yet.";

      paymentList.appendChild(empty);
      return;
    }

    payments.forEach(payment => {
      const card = document.createElement("article");
      card.className = "payment";

      const top = document.createElement("div");
      top.className = "payment-top";

      const heading = document.createElement("div");

      const name = document.createElement("h3");
      name.textContent = payment.full_name || "Unknown customer";

      const email = document.createElement("p");
      email.className = "muted";
      email.textContent = payment.email || "";

      heading.append(name, email);

      const status = document.createElement("span");
      status.className = "status";

      const paymentStatus = String(payment.status || "pending").toLowerCase();

      status.textContent = paymentStatus.toUpperCase();

      if (paymentStatus === "confirmed") {
        status.classList.add("confirmed");
      } else if (paymentStatus === "rejected") {
        status.classList.add("rejected");
      }

      top.append(heading, status);

      const details = document.createElement("div");
      details.className = "payment-details";

      details.append(
        createDetail("PAYMENT ID", payment.id),
        createDetail("CUSTOMER ID", payment.user_id),
        createDetail("AMOUNT SUBMITTED", formatPaymentBTC(payment.amount_sats)),
        createDetail("SUBMITTED", formatDate(payment.submitted_at)),
        createDetail("VERIFIED DATE", formatDate(payment.verified_at)),
        createDetail("VERIFICATION NOTE", payment.verification_note)
      );

      const txidDetail = createDetail("TRANSACTION ID (TXID)", "");

      const txidText = document.createElement("span");
      txidText.className = "txid";
      txidText.textContent = payment.txid || "Not provided";

      txidDetail.appendChild(document.createElement("br"));
      txidDetail.appendChild(txidText);

      if (payment.txid && /^[a-fA-F0-9]{64}$/.test(payment.txid)) {
        const txLink = document.createElement("a");

        txLink.href =
          `https://mempool.space/tx/${encodeURIComponent(payment.txid)}`;

        txLink.target = "_blank";
        txLink.rel = "noopener noreferrer";
        txLink.textContent = "View transaction";

        txLink.style.display = "block";
        txLink.style.marginTop = "8px";
        txLink.style.color = "#e5b83d";

        txidDetail.appendChild(txLink);
      }

      details.appendChild(txidDetail);

      const actions = document.createElement("div");
      actions.className = "actions";

      if (paymentStatus === "pending") {
        const verifyButton = document.createElement("button");

        verifyButton.className = "btn verify";
        verifyButton.textContent = "Verify on Blockchain";
        verifyButton.disabled = paymentBusy;

        verifyButton.addEventListener("click", () => {
          verifyPayment(payment.id);
        });

        const rejectButton = document.createElement("button");

        rejectButton.className = "btn reject";
        rejectButton.textContent = "Reject Payment";
        rejectButton.disabled = paymentBusy;

        rejectButton.addEventListener("click", () => {
          rejectPayment(payment.id);
        });

        actions.append(verifyButton, rejectButton);
      } else {
        const result = document.createElement("p");
        result.className = "muted";

        result.textContent = paymentStatus === "confirmed"
          ? "This payment has been confirmed."
          : "This payment has been rejected.";

        actions.appendChild(result);
      }

      card.append(top, details, actions);

      paymentList.appendChild(card);
    });
  }

  
  // LOAD PAYMENTS

  async function loadPayments(options = {}) {
    if (paymentBusy) return;

    const silent = options.silent === true;

    if (!silent) {
      paymentList.textContent = "Loading payments...";
      showPaymentMessage("Fetching customer payment records...");
    }

    try {
      const data = await apiRequest("/api/admin/payments");

      payments = Array.isArray(data.payments)
        ? data.payments
        : [];

      renderPayments();

      if (!silent) {
        showPaymentMessage(
          `${payments.length} payment record(s) loaded.`
        );
      }

    } catch (error) {
      console.error("Payment loading error:", error);

      paymentList.textContent = "Unable to load payment records.";

      if (!silent) {
        showPaymentMessage(
          error.message || "Unable to load payments."
        );
      }
    }
  }


  // VERIFY PAYMENT

  async function verifyPayment(paymentId) {
    if (paymentBusy) return;

    const confirmed = window.confirm(
      "Verify this transaction against the Bitcoin blockchain?"
    );

    if (!confirmed) return;

    paymentBusy = true;

    showPaymentMessage("Checking transaction on the Bitcoin blockchain...");

    renderPayments();

    try {
      const data = await apiRequest(
        `/api/admin/payments/${paymentId}/verify`,
        { method: "POST" }
      );

      showPaymentMessage(
        data.message || "Payment verification completed."
      );

      await loadPayments();

    } catch (error) {
      console.error("Payment verification error:", error);

      showPaymentMessage(
        error.message || "Unable to verify this payment."
      );

        } finally {
      paymentBusy = false;
      await loadPayments({ silent: true });
      renderPayments();
    }
  }

  // REJECT PAYMENT

  async function rejectPayment(paymentId) {
    if (paymentBusy) return;

    const note = window.prompt(
      "Enter the reason for rejecting this payment:"
    );

    if (note === null) return;

    const reason = note.trim();

    if (!reason) {
      showPaymentMessage("Please enter a rejection reason.");
      return;
    }

    if (reason.length > 500) {
      showPaymentMessage("The rejection reason must not exceed 500 characters.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to reject this payment?"
    );

    if (!confirmed) return;

    paymentBusy = true;

    showPaymentMessage("Processing payment rejection...");

    renderPayments();

    try {
      const data = await apiRequest(
        `/api/admin/payments/${paymentId}/reject`,
        {
          method: "POST",
          body: JSON.stringify({
            note: reason
          })
        }
      );

      showPaymentMessage(
        data.message || "Payment rejected successfully."
      );

      await loadPayments();

    } catch (error) {
      console.error("Payment rejection error:", error);

      showPaymentMessage(
        error.message || "Unable to reject this payment."
      );

        } finally {
      paymentBusy = false;
      await loadPayments({ silent: true });
      renderPayments();
    }
  }

  // EVENT LISTENERS

  searchInput.addEventListener("input", renderCustomers);

  $("refreshButton").addEventListener("click", loadCustomers);

  $("refreshPaymentsButton").addEventListener("click", loadPayments);

  $("logoutButton").addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    window.location.replace("index.html");
  });

  // INITIAL LOAD

  loadCustomers().then(() => {
    if (!adminContent.hidden) {
      loadPayments();
    }
  });
});
