
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const app = express();

app.set("trust proxy", 1);

app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5500",
  credentials: true
}));

app.use(express.json({ limit: "10kb" }));

app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false
}));

// ROOT ROUTE
app.get("/", (req, res) => {
  res.json({
    success: true,
    project: "Bitcoin Miner",
    tagline: "Smart Mining. Transparent Earnings.",
    mode: "Educational Mining Simulator",
    status: "Backend operational"
  });
});

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Bitcoin Miner API is running.",
    timestamp: new Date().toISOString()
  });
});

// DATABASE CONNECTION WILL BE ADDED NEXT

// 404 HANDLER
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found."
  });
});

// ERROR HANDLER
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  res.status(500).json({
    success: false,
    message: "An unexpected server error occurred."
  });
});

// START SERVER
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Bitcoin Miner API running on port ${PORT}`);
});
