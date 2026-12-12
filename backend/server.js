require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const path = require("path");

const app = express();
const port = Number(process.env.PORT || 3000);
const frontend = path.join(__dirname, "../frontend");

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
}));
app.use(express.json({ limit: "10kb", strict: true }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));
app.use(express.static(frontend, { extensions: ["html"], maxAge: "1h" }));

const apiLimiter = rateLimit({
  windowMs: 15 *  60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." }
});
app.use("/api", apiLimiter);

const products = [
  { id: "short-term", name: "Short-term loan", minAmountKes: 1000, maxAmountKes: 10000, minTermDays: 7, maxTermDays: 30, status: "not_available" },
  { id: "flexible", name: "Flexible loan", minAmountKes: 5000, maxAmountKes: 50000, minTermDays: 30, maxTermDays: 180, status: "not_available" }
];

app.get("/api/health", (_req, res) => res.json({
  status: "ok",
  app: "FASTLEND",
  database: "not_connected",
  applications: "disabled"
}));

app.get("/api/products", (_req, res) => res.json({
  currency: "KES",
  products,
  availableForApplication: false,
  notice: "Product ranges are placeholders. No loan offer or application is currently available."
}));

app.post("/api/applications", (_req, res) => res.status(503).json({
  error: "Online applications are not enabled.",
  message: "FASTLEND is completing its approved product, customer-protection, data-protection and security setup."
}));

app.post("/api/payments/mpesa/callback", (_req, res) => res.status(503).json({
  ResultCode: 1,
  ResultDesc: "M-Pesa processing is not configured."
}));

app.get("/apply", (_req, res) => res.sendFile(path.join(frontend, "apply.html")));
app.get("/staff", (_req, res) => res.sendFile(path.join(frontend, "admin.html")));
app.get("/privacy", (_req, res) => res.sendFile(path.join(frontend, "privacy.html")));
app.get("/terms", (_req, res) => res.sendFile(path.join(frontend, "terms.html")));
app.get("/faq", (_req, res) => res.sendFile(path.join(frontend, "faq.html")));
app.get("/contact", (_req, res) => res.sendFile(path.join(frontend, "contact.html")));

app.get("*", (_req, res) => res.sendFile(path.join(frontend, "index.html")));
app.use((err, _req, res, _next) => {
  console.error("Request error:", err.message);
  res.status(400).json({ error: "The request could not be processed." });
});

app.listen(port, () => console.log(`FASTLEND listening on ${port}`));
