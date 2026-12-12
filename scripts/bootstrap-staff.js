require("dotenv").config();
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

async function main() {
  const { DATABASE_URL, BOOTSTRAP_STAFF_EMAIL, BOOTSTRAP_STAFF_PASSWORD, BOOTSTRAP_STAFF_TOTP_SECRET, STAFF_MFA_ENCRYPTION_KEY } = process.env;
  if (!DATABASE_URL || !BOOTSTRAP_STAFF_EMAIL || !BOOTSTRAP_STAFF_PASSWORD || !BOOTSTRAP_STAFF_TOTP_SECRET || !STAFF_MFA_ENCRYPTION_KEY) {
    throw new Error("Set DATABASE_URL, BOOTSTRAP_STAFF_EMAIL, BOOTSTRAP_STAFF_PASSWORD, BOOTSTRAP_STAFF_TOTP_SECRET and STAFF_MFA_ENCRYPTION_KEY in a secure one-off environment.");
  }
  if (BOOTSTRAP_STAFF_PASSWORD.length < 14) throw new Error("Bootstrap password must be at least 14 characters.");
  if (!/^[a-f0-9]{64}$/i.test(STAFF_MFA_ENCRYPTION_KEY)) throw new Error("STAFF_MFA_ENCRYPTION_KEY must be 32 random bytes encoded as 64 hex characters.");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(STAFF_MFA_ENCRYPTION_KEY, "hex"), iv);
  const encrypted = Buffer.concat([cipher.update(BOOTSTRAP_STAFF_TOTP_SECRET, "utf8"), cipher.final()]);
  const mfaSecretEnc = [iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
  const passwordHash = await bcrypt.hash(BOOTSTRAP_STAFF_PASSWORD, 12);
  const pool = new Pool({ connectionString: DATABASE_URL, ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: true } });
  try {
    const result = await pool.query(
      "INSERT INTO staff_users (email,password_hash,role,is_active,mfa_enabled,mfa_secret_enc) VALUES ($1,$2,'admin',TRUE,TRUE,$3) ON CONFLICT (email) DO NOTHING RETURNING id,email,role",
      [BOOTSTRAP_STAFF_EMAIL.toLowerCase(), passwordHash, mfaSecretEnc]
    );
    if (!result.rowCount) throw new Error("That staff email already exists. Use the approved account-management procedure; this script never overwrites an existing account.");
    console.log("Created initial FASTLEND admin:", result.rows[0].email, "— store the TOTP seed securely and remove bootstrap secrets immediately.");
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exit(1); });
