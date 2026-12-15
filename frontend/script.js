
document.addEventListener("DOMContentLoaded", () => {

  const API_URL = "https://bitcoin-miner-api.onrender.com";

  const $ = id => document.getElementById(id);

  // ELEMENTS
  const menuToggle = $("menuToggle");
  const navigation = $("navigation");

  const registerForm = $("registerForm");
  const loginForm = $("loginForm");

  const authTitle = $("authTitle");
  const authDescription = $("authDescription");
  const authMessage = $("authMessage");

  const authSwitch = $("authSwitch");
  const registerSwitch = $("registerSwitch");

  const showLogin = $("showLogin");
  const showRegister = $("showRegister");

  const dashboard = $("dashboard");
  const loginSection = $("login");
  const navLogin = $("navLogin");
  const navLogout = $("navLogout");
  const dashboardLogout = $("dashboardLogout");

  const tokenKey = "bitcoinMinerToken";

  // MOBILE NAVIGATION
  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("active");

      menuToggle.textContent = isOpen ? "✕" : "☰";
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navigation.classList.remove("active");
        menuToggle.textContent = "☰";
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // AUTH MESSAGE
  function showMessage(message, success = false) {
    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.style.color = success ? "#16a34a" : "#dc2626";
  }

  // DASHBOARD MESSAGE
  function dashboardMessage(message) {
    const element = $("dashboardMessage");

    if (element) {
      element.textContent = message;
    }
  }

  // SWITCH TO LOGIN
  if (showLogin) {
    showLogin.addEventListener("click", () => {
      registerForm.hidden = true;
      loginForm.hidden = false;

      authTitle.textContent = "Welcome Back";
      authDescription.textContent =
        "Log in to your Bitcoin Miner account.";

      authSwitch.hidden = true;
      registerSwitch.hidden = false;

      showMessage("");
    });
  }

  // SWITCH TO REGISTRATION
  if (showRegister) {
    showRegister.addEventListener("click", () => {
      loginForm.hidden = true;
      registerForm.hidden = false;

      authTitle.textContent = "Create Your Account";
      authDescription.textContent =
        "Register to access your personal mining simulator dashboard.";

      registerSwitch.hidden = true;
      authSwitch.hidden = false;

      showMessage("");
    });
  }

  // API REQUEST
  async function apiRequest(endpoint, options = {}) {
    const response = await fetch(API_URL + endpoint, {
      ...options,
      headers: {
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.token
          ? { Authorization: "Bearer " + options.token }
          : {}),
        ...options.headers
      }
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Something went wrong.");
    }

    return result;
  }

  // REGISTRATION
  if (registerForm) {
    registerForm.addEventListener("submit", async event => {
      event.preventDefault();

      const button = registerForm.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;
      button.textContent = "Creating Account...";

      try {
        await apiRequest("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            full_name: $("fullName").value.trim(),
            email: $("registerEmail").value.trim(),
            password: $("registerPassword").value
          })
        });

        registerForm.reset();

        loginForm.hidden = false;
        registerForm.hidden = true;

        authTitle.textContent = "Account Created";
        authDescription.textContent =
          "Your account is ready. Please log in.";

        authSwitch.hidden = true;
        registerSwitch.hidden = false;

        showMessage(
          "Account created successfully! Please log in.",
          true
        );

      } catch (error) {
        showMessage(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Create Account";
      }
    });
  }

  // DISPLAY DASHBOARD
  function openDashboard() {
    if (dashboard) dashboard.hidden = false;
    if (loginSection) loginSection.hidden = true;

    if (navLogin) navLogin.hidden = true;
    if (navLogout) navLogout.hidden = false;

    if (dashboard) {
      dashboard.scrollIntoView({ behavior: "smooth" });
    }
  }

  // DISPLAY AUTHENTICATION
  function openLogin() {
    if (dashboard) dashboard.hidden = true;
    if (loginSection) loginSection.hidden = false;

    if (navLogin) navLogin.hidden = false;
    if (navLogout) navLogout.hidden = true;

    if (loginSection) {
      loginSection.scrollIntoView({ behavior: "smooth" });
    }
  }

  // SAFE HTML TEXT
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]);
  }

  // DATE FORMAT
  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Not available";
    }

    return date.toLocaleString();
  }

  // LOAD DASHBOARD DATA
  async function loadDashboard() {
    const token = sessionStorage.getItem(tokenKey);

    if (!token) {
      openLogin();
      return;
    }

    dashboardMessage("Loading your account...");

    try {
      const result = await apiRequest("/api/dashboard", {
        method: "GET",
        token
      });

      const user = result.user || {};
      const stats = result.statistics || {};

      $("dashboardName").textContent =
        user.full_name || "Miner";

      $("dashboardEmail").textContent =
        user.email || "";

      $("simulatedBalance").textContent =
        Number(stats.btc_balance || 0).toFixed(12) + " BTC";

      $("totalSessions").textContent =
        Number(stats.total_sessions || 0);

      $("runningSessions").textContent =
        Number(stats.running_sessions || 0);

      $("earningsRecords").textContent =
        Number(stats.earnings_records || 0);

      // CURRENT SESSION
      const current = result.current_session;
      const currentElement = $("currentSession");

      if (current) {
        currentElement.textContent =
          "Status: " + current.status +
          " | Started: " + formatDate(current.started_at);
      } else {
        currentElement.textContent =
          "No mining session recorded yet.";
      }

      // RECENT SESSIONS
      const sessions = result.recent_sessions || [];
      const sessionsElement = $("recentSessions");

      if (sessions.length) {
        sessionsElement.innerHTML = sessions.map(session => `
          <div class="dashboard-record">
            <strong>Session #${escapeHTML(session.id)}</strong><br>
            Status: ${escapeHTML(session.status)}<br>
            Started: ${escapeHTML(formatDate(session.started_at))}
          </div>
        `).join("");
      } else {
        sessionsElement.innerHTML =
          "<p>No sessions available yet.</p>";
      }

      // RECENT SIMULATED EARNINGS
      const earnings = result.recent_earnings || [];
      const earningsElement = $("recentEarnings");

      if (earnings.length) {
        earningsElement.innerHTML = earnings.map(earning => `
          <div class="dashboard-record">
            <strong>+${escapeHTML(
              Number(earning.mining_btc || 0).toFixed(12)
            )} BTC</strong><br>
            Recorded: ${escapeHTML(formatDate(earning.recorded_at))}
          </div>
        `).join("");
      } else {
        earningsElement.innerHTML =
          "<p>No earnings records available yet.</p>";
      }

      dashboardMessage(
        result.notice ||
        "Your bitcoin mining dashboard is ready."
      );

      openDashboard();

    } catch (error) {
      dashboardMessage(error.message);

      if (/token|authorization|unauthorized|expired/i.test(error.message)) {
        sessionStorage.removeItem(tokenKey);
        openLogin();
        showMessage("Your session has expired. Please log in again.");
      }
    }
  }

  // LOGIN
  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventDefault();

      const button = loginForm.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;
      button.textContent = "Logging In...";

      try {
        const result = await apiRequest("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: $("loginEmail").value.trim(),
            password: $("loginPassword").value
          })
        });

        sessionStorage.setItem(tokenKey, result.token);

        loginForm.reset();

        await loadDashboard();

      } catch (error) {
        showMessage(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Login";
      }
    });
  }

  // LOGOUT
  function logout() {
    sessionStorage.removeItem(tokenKey);

    openLogin();

    loginForm.hidden = false;
    registerForm.hidden = true;

    authTitle.textContent = "Welcome Back";
    authDescription.textContent =
      "Log in to your Bitcoin Miner account.";

    authSwitch.hidden = true;
    registerSwitch.hidden = false;

    showMessage("You have logged out successfully.", true);
  }

  if (navLogout) {
    navLogout.addEventListener("click", logout);
  }

  if (dashboardLogout) {
    dashboardLogout.addEventListener("click", logout);
  }

  // DASHBOARD BUTTON
  const heroDashboardButton = $("heroDashboardButton");

  if (heroDashboardButton) {
    heroDashboardButton.addEventListener("click", event => {
      if (sessionStorage.getItem(tokenKey)) {
        event.preventDefault();
        loadDashboard();
      }
    });
  }

  // RESTORE EXISTING LOGIN SESSION
  if (sessionStorage.getItem(tokenKey)) {
    loadDashboard();
  }

  console.log("Bitcoin Miner dashboard initialized successfully.");

});
