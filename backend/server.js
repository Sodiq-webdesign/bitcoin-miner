require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("./db");

const app = express();
const BTC_TESTNET_RECEIVING_ADDRESS =
  process.env.BTC_TESTNET_RECEIVING_ADDRESS || "";

const TESTNET4_API = "https://mempool.space/testnet4/api";
app.set("trust proxy", 1);

app.use(helmet());

const allowedOrigins = [
  "https://bitcoin-miner-amdx.netlify.app",
  "https://bitcoin-miner.k4u2b22.workers.dev",
  "http://localhost:5500"
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS"));
  },
  credentials: true
}));

app.use(express.json({ limit: "10kb" }));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

// AUTHENTICATION RATE LIMIT
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many attempts. Please try again later."
  }
});

// JWT TOKEN CREATION
function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "1d",
      issuer: "bitcoin-miner"
    }
  );
}

// AUTHENTICATION MIDDLEWARE
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Please log in to continue."
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = jwt.verify(
      token,
      process.env.JWT_SECRET,
      { issuer: "bitcoin-miner" }
    );

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired login session."
    });
  }
}


// ADMIN AUTHORIZATION MIDDLEWARE
async function requireAdmin(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, role
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (
      result.rows.length === 0 ||
      result.rows[0].role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Administrator access required."
      });
    }

    req.admin = result.rows[0];
    next();

  } catch (error) {
    console.error("Admin authorization error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify administrator access."
    });
  }
}

// ROOT ROUTE
app.get("/", (req, res) => {
  res.json({
    success: true,
    project: "Bitcoin Miner",
    tagline: "Smart Mining. Transparent Earnings.",
    mode: "Bitcoin Mining",
    status: "Backend operational"
  });
});

// API HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Bitcoin Miner API is running."
  });
});

// DATABASE CONNECTION TEST
app.get("/api/db-status", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS database_time"
    );

    res.json({
      success: true,
      database: "Connected",
      timestamp: result.rows[0].database_time
    });

  } catch (error) {
    console.error("Database check failed:", error.message);

    res.status(503).json({
      success: false,
      database: "Unavailable"
    });
  }
});


// USER REGISTRATION
app.post(
  "/api/auth/register",
  authLimiter,
  async (req, res) => {
    try {
      const fullName = String(req.body.full_name || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const password = String(req.body.password || "");
      const phoneNumber = String(req.body.phone_number || "").trim();
      const gender = String(req.body.gender || "").trim().toLowerCase();
      const bitcoinWalletAddress = String(
        req.body.bitcoin_wallet_address || ""
      ).trim();

      if (!fullName || !email || !password || !phoneNumber || !gender) {
        return res.status(400).json({
          success: false,
          message: "Please complete all required fields."
        });
      }

      if (fullName.length > 120) {
        return res.status(400).json({
          success: false,
          message: "Full name is too long."
        });
      }

      if (
        email.length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid email address."
        });
      }

      if (password.length < 8 || password.length > 72) {
        return res.status(400).json({
          success: false,
          message: "Password must be between 8 and 72 characters."
        });
      }

      if (phoneNumber.length > 30) {
        return res.status(400).json({
          success: false,
          message: "Phone number is too long."
        });
      }

      if (!["male", "female", "prefer not to say"].includes(gender)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid gender option."
        });
      }

      if (bitcoinWalletAddress.length > 120) {
        return res.status(400).json({
          success: false,
          message: "Bitcoin wallet address is too long."
        });
      }

      const existingUser = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists."
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO users (
          full_name,
          email,
          password_hash,
          phone_number,
          gender,
          bitcoin_wallet_address,
          role
        )
        VALUES ($1, $2, $3, $4, $5, $6, 'customer')
        RETURNING
          id,
          full_name,
          email,
          phone_number,
          gender,
          bitcoin_wallet_address,
          created_at`,
        [
          fullName,
          email,
          passwordHash,
          phoneNumber,
          gender,
          bitcoinWalletAddress || null
        ]
      );

      const user = result.rows[0];
      const token = createToken(user);

      return res.status(201).json({
        success: true,
        message: "Account created successfully.",
        token,
        user
      });

    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists."
        });
      }

      console.error("Registration error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to create your account right now."
      });
    }
  }
);

// USER LOGIN
app.post(
  "/api/auth/login",
  authLimiter,
  async (req, res) => {
    try {
      const email = String(req.body.email || "").trim().toLowerCase();
      const password = String(req.body.password || "");

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required."
        });
      }

      const result = await pool.query(
        `SELECT id, full_name, email, password_hash, role, created_at
FROM users
WHERE email = $1`,
        [email]
      );

      const user = result.rows[0];

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password."
        });
      }

      const passwordMatches = await bcrypt.compare(
        password,
        user.password_hash
      );

      if (!passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password."
        });
      }

      const token = createToken(user);

      delete user.password_hash;

      return res.json({
        success: true,
        message: "Login successful.",
        token,
        user
      });

    } catch (error) {
      console.error("Login error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to log in right now."
      });
    }
  }
);


// GET CURRENT LOGGED-IN USER
app.get("/api/auth/me", authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         full_name,
         email,
         phone_number,
         gender,
         bitcoin_wallet_address,
         created_at
       FROM users
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found."
      });
    }

    return res.json({
      success: true,
      user: result.rows[0]
    });

  } catch (error) {
    console.error("User lookup error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve account."
    });
  }
});

// PERSONAL USER DASHBOARD
app.get("/api/dashboard", authenticate, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user profile
    const userResult = await pool.query(
      `SELECT id, full_name, email, created_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User account not found."
      });
    }

    // Get simulated earnings statistics
    const statsResult = await pool.query(
      `SELECT
         COALESCE(SUM(simulated_btc), 0) AS simulated_balance,
         COUNT(*) AS earnings_records
       FROM mining_earnings
       WHERE user_id = $1`,
      [userId]
    );

    // Get mining session statistics
    const sessionStatsResult = await pool.query(
      `SELECT
         COUNT(*) AS total_sessions,
         COUNT(*) FILTER (
           WHERE status = 'running'
         ) AS running_sessions
       FROM mining_sessions
       WHERE user_id = $1`,
      [userId]
    );

    // Get latest mining session
    const currentSessionResult = await pool.query(
      `SELECT id, status, started_at, stopped_at
       FROM mining_sessions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId]
    );

    // Get recent mining sessions
    const sessionsResult = await pool.query(
      `SELECT id, status, started_at, stopped_at, created_at
       FROM mining_sessions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [userId]
    );

    // Get recent simulated earnings
    const earningsResult = await pool.query(
      `SELECT id, simulated_btc, recorded_at
       FROM mining_earnings
       WHERE user_id = $1
       ORDER BY recorded_at DESC
       LIMIT 10`,
      [userId]
    );

    return res.json({
      success: true,
      mode: "Educational Mining Simulator",
      notice: "All displayed mining earnings are simulated and have no real monetary value.",
      user: userResult.rows[0],
      statistics: {
        simulated_balance:
          statsResult.rows[0].simulated_balance,
        earnings_records:
          Number(statsResult.rows[0].earnings_records),
        total_sessions:
          Number(sessionStatsResult.rows[0].total_sessions),
        running_sessions:
          Number(sessionStatsResult.rows[0].running_sessions)
      },
      current_session: currentSessionResult.rows[0] || null,
      recent_sessions: sessionsResult.rows,
      recent_earnings: earningsResult.rows
    });

  } catch (error) {
    console.error("Dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load your dashboard."
    });
  }
});


// ==========================================
// BITCOIN PAYMENT SYSTEM
// ==========================================

// GET CUSTOMER RECEIVING WALLET
app.get(
  "/api/payments/wallet",
  authenticate,
  (req, res) => {
    const address = process.env.BTC_RECEIVING_ADDRESS;
app.get("/api/testnet/payments/wallet", authenticate, (req, res) => {
  if (!BTC_TESTNET_RECEIVING_ADDRESS) {
    return res.status(503).json({
      success: false,
      message: "Testnet4 receiving address is not configured yet."
    });
  }

  res.json({
    success: true,
    network: "bitcoin-testnet4",
    receiving_address: BTC_TESTNET_RECEIVING_ADDRESS
  });
});
    if (!address) {
      return res.status(503).json({
        success: false,
        message: "Bitcoin receiving wallet is not configured."
      });
    }

    return res.json({
      success: true,
      network: "bitcoin-mainnet",
      receiving_address: address
    });
  }
);


// CUSTOMER: SUBMIT BITCOIN PAYMENT
app.post(
  "/api/payments",
  authenticate,
  async (req, res) => {
    try {
      const amountBTC = String(req.body.amount_btc || "").trim();
      const txid = String(req.body.txid || "").trim().toLowerCase();

      if (!/^(0|[1-9]\d*)(\.\d{1,8})?$/.test(amountBTC)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid BTC amount with up to 8 decimal places."
        });
      }

      if (!/^[a-f0-9]{64}$/.test(txid)) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid 64-character Bitcoin transaction ID."
        });
      }

      const [whole, fraction = ""] = amountBTC.split(".");
      const amountSats =
        BigInt(whole) * 100000000n +
        BigInt(fraction.padEnd(8, "0"));

      if (amountSats <= 0n || amountSats > 2100000000000000n) {
        return res.status(400).json({
          success: false,
          message: "Payment amount is outside the valid Bitcoin supply range."
        });
      }

      const result = await pool.query(
        `INSERT INTO payments (
          user_id,
          amount_sats,
          txid,
          status
        )
        VALUES ($1, $2, $3, 'pending')
        RETURNING id, amount_sats, txid, status, submitted_at`,
        [req.user.id, amountSats.toString(), txid]
      );

      return res.status(201).json({
        success: true,
        message: "Payment submitted for verification.",
        payment: result.rows[0]
      });

    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "This transaction ID has already been submitted."
        });
      }

      console.error("Payment submission error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to submit payment."
      });
    }
  }
);


// CUSTOMER: VIEW OWN PAYMENT HISTORY
app.get(
  "/api/payments",
  authenticate,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           id,
           amount_sats,
           txid,
           status,
           submitted_at,
           verified_at,
           verification_note
         FROM payments
         WHERE user_id = $1
         ORDER BY submitted_at DESC`,
        [req.user.id]
      );

      return res.json({
        success: true,
        payments: result.rows
      });

    } catch (error) {
      console.error("Payment history error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to load payment history."
      });
    }
  }
);


// ADMIN: VIEW ALL PAYMENT SUBMISSIONS
app.get(
  "/api/admin/payments",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           p.id,
           p.user_id,
           u.full_name,
           u.email,
           p.amount_sats,
           p.txid,
           p.status,
           p.submitted_at,
           p.verified_at,
           p.verified_by,
           p.verification_note
         FROM payments p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.submitted_at DESC`
      );

      return res.json({
        success: true,
        payments: result.rows
      });

    } catch (error) {
      console.error("Admin payment lookup error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to load payment submissions."
      });
    }
  }
);



// ADMIN: VERIFY BITCOIN PAYMENT ON BLOCKCHAIN
app.post(
  "/api/admin/payments/:id/verify",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const paymentId = Number(req.params.id);

      if (!Number.isSafeInteger(paymentId) || paymentId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      const paymentResult = await pool.query(
        `SELECT *
         FROM payments
         WHERE id = $1
         AND status = 'pending'`,
        [paymentId]
      );

      if (paymentResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Pending payment not found."
        });
      }

      const payment = paymentResult.rows[0];
      const address = process.env.BTC_RECEIVING_ADDRESS;

      if (!address) {
        return res.status(503).json({
          success: false,
          message: "Receiving wallet is not configured."
        });
      }

      // Validate submitted transaction ID.
      if (!/^[a-fA-F0-9]{64}$/.test(payment.txid || "")) {
        return res.status(422).json({
          success: false,
          message: "Invalid Bitcoin transaction ID."
        });
      }

      // Validate payment amount.
      let submittedSats;

      try {
        submittedSats = BigInt(payment.amount_sats);
      } catch {
        return res.status(422).json({
          success: false,
          message: "Invalid submitted payment amount."
        });
      }

      if (submittedSats <= 0n) {
        return res.status(422).json({
          success: false,
          message: "Payment amount must be greater than zero."
        });
      }

      // Retrieve transaction from Bitcoin blockchain API.
      const txResponse = await fetch(
        `https://mempool.space/api/tx/${payment.txid}`,
        { signal: AbortSignal.timeout(15000) }
      );

      if (txResponse.status === 404) {
        return res.status(422).json({
          success: false,
          message: "Bitcoin transaction was not found."
        });
      }

      if (!txResponse.ok) {
        throw new Error("Bitcoin transaction service unavailable.");
      }

      const transaction = await txResponse.json();

      // Ensure returned transaction matches submitted TXID.
      if (
        typeof transaction.txid !== "string" ||
        transaction.txid.toLowerCase() !== payment.txid.toLowerCase()
      ) {
        return res.status(422).json({
          success: false,
          message: "Transaction ID does not match the blockchain record."
        });
      }

      if (!Array.isArray(transaction.vout)) {
        throw new Error("Invalid transaction output data.");
      }

      // Calculate the amount sent to the receiving wallet.
      let receivedSats = 0n;

      for (const output of transaction.vout) {
        if (
          output.scriptpubkey_address === address &&
          Number.isSafeInteger(output.value) &&
          output.value >= 0
        ) {
          receivedSats += BigInt(output.value);
        }
      }

      if (receivedSats < submittedSats) {
        return res.status(422).json({
          success: false,
          message: "The transaction does not send the submitted amount to your receiving wallet."
        });
      }

      // Check blockchain confirmation status.
      if (
        !transaction.status ||
        transaction.status.confirmed !== true
      ) {
        return res.status(409).json({
          success: false,
          message: "Transaction is not yet confirmed on the Bitcoin blockchain."
        });
      }

      const blockHeight = transaction.status.block_height;

      if (
        !Number.isSafeInteger(blockHeight) ||
        blockHeight <= 0
      ) {
        throw new Error("Invalid transaction block height.");
      }

      // Retrieve latest Bitcoin block height.
      const tipResponse = await fetch(
        "https://mempool.space/api/blocks/tip/height",
        { signal: AbortSignal.timeout(15000) }
      );

      if (!tipResponse.ok) {
        throw new Error("Unable to check Bitcoin confirmation count.");
      }

      const tipText = (await tipResponse.text()).trim();

      if (!/^\d+$/.test(tipText)) {
        throw new Error("Invalid Bitcoin blockchain height.");
      }

      const tipHeight = Number(tipText);

      if (!Number.isSafeInteger(tipHeight) || tipHeight < blockHeight) {
        return res.status(409).json({
          success: false,
          message: "Unable to establish the current confirmation count."
        });
      }

      const confirmations = tipHeight - blockHeight + 1;

      // Require at least THREE confirmations.
      if (confirmations < 3) {
        return res.status(409).json({
          success: false,
          message: `Payment has ${confirmations} confirmation(s). At least 3 are required.`
        });
      }

      // Atomic update: only one request can confirm a pending payment.
      const update = await pool.query(
        `UPDATE payments
         SET status = 'confirmed',
             verified_at = NOW(),
             verified_by = $1,
             verification_note = $2
         WHERE id = $3
         AND status = 'pending'
         RETURNING id, status, verified_at`,
        [
          req.user.id,
          `Blockchain verified. Confirmations: ${confirmations}.`,
          paymentId
        ]
      );

      if (update.rows.length === 0) {
        return res.status(409).json({
          success: false,
          message: "Payment was already processed."
        });
      }

      return res.json({
        success: true,
        message: "Bitcoin payment independently verified with at least 3 confirmations.",
        confirmations,
        payment: update.rows[0]
      });

    } catch (error) {
      console.error("Payment verification error:", error.message);

      return res.status(502).json({
        success: false,
        message: "Unable to verify the transaction right now. Please retry."
      });
    }
  }
);



// ADMIN: REJECT PAYMENT
app.post(
  "/api/admin/payments/:id/reject",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const paymentId = Number(req.params.id);
      const note = String(req.body.note || "").trim();

      if (!Number.isSafeInteger(paymentId) || paymentId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment ID."
        });
      }

      if (!note || note.length > 500) {
        return res.status(400).json({
          success: false,
          message: "Enter a rejection reason of up to 500 characters."
        });
      }

      const result = await pool.query(
        `UPDATE payments
         SET status = 'rejected',
             verified_at = NOW(),
             verified_by = $1,
             verification_note = $2
         WHERE id = $3
         AND status = 'pending'
         RETURNING id, status, verified_at, verification_note`,
        [req.user.id, note, paymentId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Pending payment not found."
        });
      }

      return res.json({
        success: true,
        message: "Payment rejected.",
        payment: result.rows[0]
      });

    } catch (error) {
      console.error("Payment rejection error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to reject payment."
      });
    }
  }
);

 // ADMIN: VIEW ALL CUSTOMERS
app.get(
  "/api/admin/customers",
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name,
          u.email,
          u.phone_number,
          u.gender,
          u.bitcoin_wallet_address,
          u.created_at,

          (
            SELECT COUNT(*)
            FROM mining_sessions ms
            WHERE ms.user_id = u.id
          ) AS total_sessions,

          (
            SELECT COUNT(*)
            FROM mining_sessions ms
            WHERE ms.user_id = u.id
            AND ms.status = 'running'
          ) AS running_sessions,

          (
            SELECT COALESCE(SUM(me.simulated_btc), 0)
            FROM mining_earnings me
            WHERE me.user_id = u.id
          ) AS simulated_balance

        FROM users u
        WHERE u.role = 'customer'
        ORDER BY u.created_at DESC
      `);

      return res.json({
        success: true,
        customers: result.rows
      });

    } catch (error) {
      console.error("Admin customer lookup error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to load customers."
      });
    }
  }
);


// ADMIN: START CUSTOMER SIMULATED SESSION
app.post(
  "/api/admin/customers/:id/start",
  authenticate,
  requireAdmin,
  async (req, res) => {
    const customerId = Number(req.params.id);

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID."
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const customer = await client.query(
        `SELECT id
         FROM users
         WHERE id = $1
         AND role = 'customer'
         FOR UPDATE`,
        [customerId]
      );

      if (customer.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          success: false,
          message: "Customer not found."
        });
      }

      const activeSession = await client.query(
        `SELECT id
         FROM mining_sessions
         WHERE user_id = $1
         AND status = 'running'
         LIMIT 1`,
        [customerId]
      );

      if (activeSession.rows.length > 0) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          success: false,
          message: "This customer already has an active session."
        });
      }

      const result = await client.query(
        `INSERT INTO mining_sessions (
          user_id,
          status,
          started_at
        )
        VALUES ($1, 'running', NOW())
        RETURNING id, user_id, status, started_at, created_at`,
        [customerId]
      );

      await client.query("COMMIT");

      return res.status(201).json({
        success: true,
        message: "Simulated mining session started.",
        session: result.rows[0]
      });

    } catch (error) {
      await client.query("ROLLBACK");

      console.error("Start session error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to start simulated session."
      });

    } finally {
      client.release();
    }
  }
);


// ADMIN: STOP CUSTOMER SIMULATED SESSION
app.post(
  "/api/admin/customers/:id/stop",
  authenticate,
  requireAdmin,
  async (req, res) => {
    const customerId = Number(req.params.id);

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid customer ID."
      });
    }

    try {
      const result = await pool.query(
        `UPDATE mining_sessions
         SET status = 'stopped',
             stopped_at = NOW()
         WHERE id = (
           SELECT id
           FROM mining_sessions
           WHERE user_id = $1
           AND status = 'running'
           ORDER BY started_at DESC
           LIMIT 1
         )
         RETURNING id, user_id, status, started_at, stopped_at`,
        [customerId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "No active session found for this customer."
        });
      }

      return res.json({
        success: true,
        message: "Simulated mining session stopped.",
        session: result.rows[0]
      });

    } catch (error) {
      console.error("Stop session error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to stop simulated session."
      });
    }
  }
);

// START SERVER
const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Bitcoin Miner API running on port ${PORT}`);
});
