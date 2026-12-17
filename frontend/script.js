
document.addEventListener("DOMContentLoaded", () => {

  const API_URL = "https://bitcoin-miner-api.onrender.com";
  const TOKEN_KEY = "bitcoinMinerToken";

  const $ = id => document.getElementById(id);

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

  const navLogin = $("navLogin");
  const navLogout = $("navLogout");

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

  // API REQUEST
  async function apiRequest(endpoint, options = {}) {
    const { token, ...fetchOptions } = options;

    const response = await fetch(API_URL + endpoint, {
      ...fetchOptions,
      headers: {
        ...(fetchOptions.body
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token
          ? { Authorization: "Bearer " + token }
          : {}),
        ...fetchOptions.headers
      }
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Something went wrong.");
    }

    return result;
  }

  // SWITCH TO LOGIN
  if (showLogin) {
    showLogin.addEventListener("click", () => {
      if (registerForm) registerForm.hidden = true;
      if (loginForm) loginForm.hidden = false;

      if (authTitle) authTitle.textContent = "Welcome Back";

      if (authDescription) {
        authDescription.textContent =
          "Log in to your Bitcoin Miner account.";
      }

      if (authSwitch) authSwitch.hidden = true;
      if (registerSwitch) registerSwitch.hidden = false;

      showMessage("");
    });
  }

  // SWITCH TO REGISTRATION
  if (showRegister) {
    showRegister.addEventListener("click", () => {
      if (loginForm) loginForm.hidden = true;
      if (registerForm) registerForm.hidden = false;

      if (authTitle) authTitle.textContent = "Create Your Account";

      if (authDescription) {
        authDescription.textContent =
          "Register to access your personal mining dashboard.";
      }

      if (registerSwitch) registerSwitch.hidden = true;
      if (authSwitch) authSwitch.hidden = false;

      showMessage("");
    });
  }


// REGISTRATION
if (registerForm) {
  registerForm.addEventListener("submit", async event => {
    event.preventDefault();

    const button = registerForm.querySelector(
      'button[type="submit"]'
    );

    if (button) {
      button.disabled = true;
      button.textContent = "Creating Account...";
    }

    try {
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: $("fullName")?.value.trim(),
          email: $("registerEmail")?.value.trim(),
          phone_number: $("phoneNumber")?.value.trim(),
          gender: $("gender")?.value,
          bitcoin_wallet_address: $("bitcoinWallet")?.value.trim(),
          password: $("registerPassword")?.value
        })
      });

      registerForm.reset();
      registerForm.hidden = true;

      if (loginForm) {
        loginForm.hidden = false;
      }

      if (authTitle) authTitle.textContent = "Account Created";

      if (authDescription) {
        authDescription.textContent =
          "Your account is ready. Please log in.";
      }

      if (authSwitch) authSwitch.hidden = true;
      if (registerSwitch) registerSwitch.hidden = false;

      showMessage(
        "Account created successfully! Please log in.",
        true
      );

    } catch (error) {
      showMessage(error.message);
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Create Account";
      }
    }
  });
}

  
  // LOGIN
  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventDefault();

      const button = loginForm.querySelector(
        'button[type="submit"]'
      );

      if (button) {
        button.disabled = true;
        button.textContent = "Logging In...";
      }

      try {
        const result = await apiRequest("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: $("loginEmail").value.trim(),
            password: $("loginPassword").value
          })
        });

        if (!result.token) {
          throw new Error("Login token was not returned.");
        }

        sessionStorage.setItem(TOKEN_KEY, result.token);

        loginForm.reset();

        if (result.user && result.user.role === "admin") {
          window.location.replace("admin.html");
        } else {
          window.location.replace("dashboard.html");
        }

      } catch (error) {
        showMessage(error.message);
      } finally {
        if (button) {
          button.disabled = false;
          button.textContent = "Login";
        }
      }
    });
  }


  // LOGOUT
  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    window.location.replace("index.html");
  }

  if (navLogout) {
    navLogout.addEventListener("click", logout);
  }

  // DASHBOARD BUTTON
  const heroDashboardButton = $("heroDashboardButton");

  if (heroDashboardButton) {
    heroDashboardButton.addEventListener("click", event => {
      if (sessionStorage.getItem(TOKEN_KEY)) {
        event.preventDefault();
        window.location.href = "dashboard.html";
      }
    });
  }

  // RESTORE LOGIN SESSION
  if (sessionStorage.getItem(TOKEN_KEY)) {
    window.location.replace("dashboard.html");
  }

  console.log("Bitcoin Miner authentication initialized.");

});
