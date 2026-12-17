
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">

  <title>Admin Dashboard | Bitcoin Miner</title>

  <style>
    :root {
      --bg: #0b1119;
      --panel: #121c28;
      --gold: #e5b83d;
      --text: #f5f6f8;
      --muted: #9aa7b5;
      --border: rgba(255,255,255,.09);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: Arial, sans-serif;
    }

    button, input {
      font: inherit;
    }

    button {
      cursor: pointer;
    }

    .container {
      width: min(1200px, 94%);
      margin: 30px auto;
    }

    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 15px;
      flex-wrap: wrap;
    }

    .brand {
      color: var(--gold);
      font-size: 21px;
      font-weight: bold;
    }

    .btn {
      border: 0;
      border-radius: 7px;
      padding: 11px 17px;
      font-weight: bold;
    }

    .logout {
      background: var(--gold);
      color: #111;
    }

    .header {
      margin: 45px 0 25px;
    }

    .header h1 {
      margin-bottom: 8px;
    }

    .muted {
      color: var(--muted);
    }

    .notice {
      padding: 15px;
      background: #332b16;
      border: 1px solid #8c702e;
      border-radius: 9px;
      color: #f5d477;
      line-height: 1.6;
      margin-bottom: 25px;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 15px;
      margin-bottom: 25px;
    }

    .card, .panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
    }

    .card span {
      color: var(--muted);
      font-size: 12px;
    }

    .card h2 {
      color: var(--gold);
      overflow-wrap: anywhere;
    }

    .panel {
      margin-bottom: 22px;
    }

    .panel h2 {
      color: var(--gold);
      font-size: 19px;
    }

    .toolbar {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin: 18px 0;
    }

    .toolbar input {
      flex: 1;
      min-width: 200px;
      background: #0b1119;
      color: white;
      border: 1px solid var(--border);
      padding: 13px;
      border-radius: 7px;
    }

    .refresh {
      background: var(--gold);
      color: #111;
    }

    .customer {
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 17px;
      margin-bottom: 14px;
      overflow-wrap: anywhere;
    }

    .customer-top {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .customer h3 {
      margin: 0 0 8px;
    }

    .customer-details {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
      margin: 18px 0;
    }

    .detail {
      background: #0b1119;
      padding: 12px;
      border-radius: 7px;
      font-size: 13px;
    }

    .detail strong {
      display: block;
      color: var(--muted);
      margin-bottom: 6px;
      font-size: 11px;
    }

    .status {
      color: #f5d477;
      font-weight: bold;
    }

    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .start {
      background: #218b58;
      color: white;
    }

    .stop {
      background: #b83b3b;
      color: white;
    }

    .btn:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    #message {
      color: var(--gold);
      margin: 15px 0;
      line-height: 1.5;
    }

    [hidden] {
      display: none !important;
    }

    @media(max-width: 500px) {
      .container {
        margin: 20px auto;
      }

      .header {
        margin-top: 30px;
      }

      .card, .panel {
        padding: 16px;
      }
    }
  </style>
</head>

<body>

  <main class="container">

    <header class="topbar">
      <div class="brand">₿ BITCOIN MINER</div>
      <button class="btn logout" id="logoutButton">
        Logout
      </button>
    </header>

    <section class="header">
      <p class="muted">ADMINISTRATION PANEL</p>
      <h1>Welcome, Administrator</h1>
      <p class="muted">Manage customers and simulator sessions.</p>
    </section>

    <div class="notice">
      <strong>Educational Mining Simulator</strong><br>
      All BTC balances and mining sessions shown here are simulated.
      They have no real monetary value and cannot be withdrawn.
    </div>

    <p id="message" role="status">Checking administrator access...</p>

    <section id="adminContent" hidden>

      <div class="stats">

        <article class="card">
          <span>TOTAL CUSTOMERS</span>
          <h2 id="totalCustomers">0</h2>
        </article>

        <article class="card">
          <span>ACTIVE SIMULATED SESSIONS</span>
          <h2 id="activeSessions">0</h2>
        </article>

        <article class="card">
          <span>TOTAL SIMULATED BTC</span>
          <h2 id="totalSimulatedBTC">0.000000000000 BTC</h2>
        </article>

      </div>

      <section class="panel">

        <h2>Customer Management</h2>

        <p class="muted">
          View customer profiles and control their simulated sessions.
        </p>

        <div class="toolbar">

          <input
            type="search"
            id="customerSearch"
            placeholder="Search by name, email or phone..."
          >

          <button class="btn refresh" id="refreshButton">
            Refresh
          </button>

        </div>

        <div id="customerList">
          Loading customers...
        </div>

      </section>

    </section>

  </main>

  <script src="admin.js?v=1"></script>

</body>
</html>
