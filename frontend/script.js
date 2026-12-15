
document.addEventListener("DOMContentLoaded", () => {

  const API_URL = "https://bitcoin-miner-api.onrender.com";

  // MOBILE NAVIGATION
  const menuToggle = document.getElementById("menuToggle");
  const navigation = document.getElementById("navigation");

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

  // AUTHENTICATION ELEMENTS
  const registerForm = document.getElementById("registerForm");
  const loginForm = document.getElementById("loginForm");
  const authTitle = document.getElementById("authTitle");
  const authDescription = document.getElementById("authDescription");
  const authMessage = document.getElementById("authMessage");
  const authSwitch = document.getElementById("authSwitch");
  const registerSwitch = document.getElementById("registerSwitch");
  const showLogin = document.getElementById("showLogin");
  const showRegister = document.getElementById("showRegister");

  function showMessage(message, success = false) {
    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.style.color = success ? "#16a34a" : "#dc2626";
  }

  // SWITCH TO LOGIN
  if (showLogin) {
    showLogin.addEventListener("click", () => {
      registerForm.hidden = true;
      loginForm.hidden = false;

      authTitle.textContent = "Welcome Back";
      authDescription.textContent = "Log in to your Bitcoin Miner account.";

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
  async function apiRequest(endpoint, data) {
    const response = await fetch(API_URL + endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Something went wrong.");
    }

    return result;
  }

  // USER REGISTRATION
  if (registerForm) {
    registerForm.addEventListener("submit", async event => {
      event.preventDefault();

      const button = registerForm.querySelector(
        'button[type="submit"]'
      );

      button.disabled = true;
      button.textContent = "Creating Account...";

      try {
        const result = await apiRequest("/api/auth/register", {
          full_name: document.getElementById("fullName").value.trim(),
          email: document.getElementById("registerEmail").value.trim(),
          password: document.getElementById("registerPassword").value
        });

        // Save login session
        sessionStorage.setItem("bitcoinMinerToken", result.token);

        showMessage("Account created successfully!", true);

        registerForm.reset();

        // Move to login for a fresh login
        sessionStorage.removeItem("bitcoinMinerToken");

        loginForm.hidden = false;
        registerForm.hidden = true;

        authTitle.textContent = "Account Created";
        authDescription.textContent =
          "Your account is ready. Please log in.";

        authSwitch.hidden = true;
        registerSwitch.hidden = false;

      } catch (error) {
        showMessage(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Create Account";
      }
    });
  }

  // USER LOGIN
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
          email: document.getElementById("loginEmail").value.trim(),
          password: document.getElementById("loginPassword").value
        });

        // Save authentication token
        sessionStorage.setItem("bitcoinMinerToken", result.token);

        showMessage("Login successful! Welcome, " + result.user.full_name, true);

        loginForm.reset();

        // Dashboard will be connected in the next stage
      } catch (error) {
        showMessage(error.message);
      } finally {
        button.disabled = false;
        button.textContent = "Login";
      }
    });
  }

  // DASHBOARD BUTTON
  const loginButton = document.getElementById("loginButton");

  if (loginButton) {
    loginButton.addEventListener("click", () => {
      document.getElementById("login")?.scrollIntoView({
        behavior: "smooth"
      });
    });
  }

  console.log("Bitcoin Miner website initialized successfully.");

});
