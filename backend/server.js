require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const speakeasy = require("speakeasy");
const crypto = require("crypto");
const path = require("path");

const app = express();
const port = Number(process.env.PORT || 3000);
const frontend = path.join(__dirname, "../frontend");
const databaseReady = Boolean(process.env.DATABASE_URL);
const sessionSecret = process.env.SESSION_SECRET || "";
const encryptionKey = process.env.STAFF_MFA_ENCRYPTION_KEY || "";
const pool = databaseReady ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: true },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
}) : null;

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

if (pool && sessionSecret.length >= 32) {
  const PgStore = connectPgSimple(session);
  app.use(session({
    store: new PgStore({ pool, tableName: "user_sessions", createTableIfMissing: true }),
    name: "fastlend.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 8 * 60 * 60 * 1000
    }
  }));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please try again later." }
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Try again later." }
});
app.use("/api", apiLimiter);
app.use(express.static(frontend, { extensions: ["html"], maxAge: "1h" }));

const products = [
  { id: "short-term", name: "Short-term loan", minAmountKes: 1000, maxAmountKes: 10000, minTermDays: 7, maxTermDays: 30, status: "not_available" },
  { id: "flexible", name: "Flexible loan", minAmountKes: 5000, maxAmountKes: 50000, minTermDays: 30, maxTermDays: 180, status: "not_available" }
];

function configured(res) {
  if (!pool || sessionSecret.length < 32 || !/^[a-f0-9]{64}$/i.test(encryptionKey)) {
    res.status(503).json({ error: "Staff services are not configured. Contact the system administrator." });
    return false;
  }
  return true;
}
function decryptMfaSecret(value) {
  const [ivHex, tagHex, dataHex] = String(value || "").split(":");
  if (!ivHex || !tagHex || !dataHex) throw new Error("Invalid encrypted MFA secret");
  const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(encryptionKey, "hex"), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}
function requireStaff(req, res, next) {
  if (!pool || !req.session || !req.session.staffId) return res.status(401).json({ error: "Staff sign-in required." });
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.session.staffRole)) return res.status(403).json({ error: "You do not have permission to perform this action." });
    next();
  };
}
function requireSameSiteRequest(req, res, next) {
  if (req.get("x-fastlend-request") !== "1") return res.status(403).json({ error: "Request verification failed." });
  const origin = req.get("origin");
  if (origin) {
    try {
      const expected = process.env.PUBLIC_APP_URL;
      if (!expected || new URL(origin).origin !== new URL(expected).origin) return res.status(403).json({ error: "Request origin is not allowed." });
    } catch (_error) { return res.status(403).json({ error: "Request origin is not allowed." }); }
  }
  next();
}
async function audit(staffId, action, entityType, entityId, metadata = {}) {
  await pool.query(
    "INSERT INTO audit_logs (actor_staff_id, action, entity_type, entity_id, metadata) VALUES ($1,$2,$3,$4,$5)",
    [staffId, action, entityType, entityId, metadata]
  );
}

app.get("/api/health", async (_req, res) => {
  let db = "not_configured";
  if (pool) {
    try { await pool.query("SELECT 1"); db = "connected"; }
    catch (_error) { db = "unavailable"; }
  }
  res.json({
    status: db === "connected" && sessionSecret.length >= 32 && /^[a-f0-9]{64}$/i.test(encryptionKey) ? "ok" : "degraded",
    app: "FASTLEND",
    database: db,
    staffAuthentication: Boolean(pool && sessionSecret.length >= 32 && /^[a-f0-9]{64}$/i.test(encryptionKey)),
    readyForApplications: false,
    customerApplications: "disabled",
    mpesa: "not_configured",
    disbursement: "not_configured"
  });
});
app.get("/api/products", (_req, res) => res.json({
  currency: "KES", products, availableForApplication: false,
  notice: "Product ranges are placeholders. No loan offer or application is currently available."
}));

app.post("/api/staff/login", loginLimiter, requireSameSiteRequest, async (req, res) => {
  if (!configured(res)) return;
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const token = String(req.body.otp || "").replace(/\s/g, "");
  if (!email || !password || !/^\d{6}$/.test(token)) return res.status(400).json({ error: "Enter your staff email, password and six-digit authenticator code." });
  try {
    const result = await pool.query(
      "SELECT id, email, password_hash, role, is_active, mfa_secret_enc FROM staff_users WHERE lower(email) = $1 LIMIT 1",
      [email]
    );
    const staff = result.rows[0];
    const validPassword = staff && await bcrypt.compare(password, staff.password_hash);
    let validOtp = false;
    if (staff && staff.mfa_secret_enc) {
      try {
        validOtp = speakeasy.totp.verify({ secret: decryptMfaSecret(staff.mfa_secret_enc), encoding: "base32", token, window: 1 });
      } catch (_error) { validOtp = false; }
    }
    if (!staff || !staff.is_active || !validPassword || !validOtp) {
      return res.status(401).json({ error: "The sign-in details could not be verified." });
    }
    await pool.query("UPDATE staff_users SET last_login_at = NOW() WHERE id = $1", [staff.id]);
    await new Promise((resolve, reject) => req.session.regenerate(error => error ? reject(error) : resolve()));
    req.session.staffId = staff.id;
    req.session.staffRole = staff.role;
    req.session.staffEmail = staff.email;
    await audit(staff.id, "staff.login", "staff_user", staff.id);
    res.json({ authenticated: true, staff: { email: staff.email, role: staff.role } });
  } catch (error) {
    console.error("Staff login error:", error.message);
    res.status(503).json({ error: "Staff sign-in is temporarily unavailable." });
  }
});
app.get("/api/staff/me", requireStaff, (req, res) => res.json({
  authenticated: true, staff: { email: req.session.staffEmail, role: req.session.staffRole }
}));
app.post("/api/staff/logout", requireStaff, requireSameSiteRequest, async (req, res) => {
  const id = req.session.staffId;
  try { await audit(id, "staff.logout", "staff_user", id); } catch (_error) {}
  req.session.destroy(() => res.json({ authenticated: false }));
});
app.get("/api/staff/applications", requireStaff, requireRole("admin", "loan_officer", "compliance", "read_only"), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.requested_amount_kes, a.requested_term_days, a.status, a.created_at,
              a.updated_at, a.assigned_staff_id, c.full_name, c.phone_e164
       FROM loan_applications a JOIN customers c ON c.id = a.customer_id
       ORDER BY a.created_at DESC LIMIT 100`
    );
    res.json({ applications: result.rows });
  } catch (error) {
    console.error("Application list error:", error.message);
    res.status(503).json({ error: "Applications could not be loaded." });
  }
});
app.patch("/api/staff/applications/:id/review", requireStaff, requireRole("admin", "loan_officer"), requireSameSiteRequest, async (req, res) => {
  const id = req.params.id;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({ error: "Invalid application reference." });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE loan_applications SET status = 'under_review', assigned_staff_id = $1, updated_at = NOW()
       WHERE id = $2 AND status = 'submitted'
       RETURNING id, status, updated_at`,
      [req.session.staffId, id]
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "This application is no longer awaiting review." });
    }
    await client.query(
      "INSERT INTO audit_logs (actor_staff_id, action, entity_type, entity_id, metadata) VALUES ($1,$2,$3,$4,$5)",
      [req.session.staffId, "application.review_started", "loan_application", id, { status: "under_review" }]
    );
    await client.query("COMMIT");
    res.json({ application: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Review update error:", error.message);
    res.status(503).json({ error: "The application could not be updated." });
  } finally { client.release(); }
});

app.post("/api/applications", (_req, res) => res.status(503).json({
  error: "Customer applications are not open yet.",
  message: "Customer verification, approved loan products, affordability checks and customer disclosures must be configured before applications can be accepted."
}));
app.post("/api/payments/mpesa/callback", (_req, res) => res.status(503).json({
  ResultCode: 1, ResultDesc: "M-Pesa processing is not configured."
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
process.on("SIGTERM", async () => { if (pool) await pool.end(); process.exit(0); });
