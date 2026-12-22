// server.js — RideShare (ESM, "type": "module")

// -------------------- Imports & Setup --------------------
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import rateLimit from "express-rate-limit";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Behind Vercel/Render's proxy: use the real client IP (needed for rate limiting)
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// -------------------- Config --------------------
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-please-change";
const ACCESS_TOKEN_EXPIRES = process.env.ACCESS_TOKEN_EXPIRES || "15m";
const REFRESH_TOKEN_EXPIRES = process.env.REFRESH_TOKEN_EXPIRES || "30d";
const DEV_ALLOW_UNKNOWN_CITIES = process.env.DEV_ALLOW_UNKNOWN_CITIES === "true";

// -------------------- Database (TLS forced) --------------------
// TLS is required for managed Postgres; local dev can opt out with sslmode=disable
const DB_URL = process.env.DATABASE_URL || "";
const DB_NO_SSL = /sslmode=disable/.test(DB_URL);
const pool = new Pool(
  DB_NO_SSL
    ? { connectionString: DB_URL }
    : {
        connectionString: DB_URL.includes("sslmode=") ? DB_URL : `${DB_URL}?sslmode=require`,
        ssl: { require: true, rejectUnauthorized: false },
      }
);

// Ensure refresh_tokens exists (idempotent)
async function ensureRefreshTable() {
  const q = `
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      token TEXT PRIMARY KEY,
      uid INT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      expires_at TIMESTAMPTZ
    );
  `;
  await pool.query(q);
}
ensureRefreshTable().catch((e) =>
  console.warn("refresh_tokens ensure error:", e?.message)
);

// Connection requests: u1 = requester, u2 = recipient.
// status 'pending' until the recipient accepts; existing rows default to 'accepted'.
async function ensureConnectionStatus() {
  await pool.query(`
    ALTER TABLE connections
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'accepted';
  `);
}
ensureConnectionStatus().catch((e) =>
  console.warn("connections.status ensure error:", e?.message)
);

// Driver / car details for each ride (all optional)
async function ensureDriverColumns() {
  await pool.query(`
    ALTER TABLE groups
      ADD COLUMN IF NOT EXISTS driver_name  TEXT,
      ADD COLUMN IF NOT EXISTS driver_phone TEXT,
      ADD COLUMN IF NOT EXISTS car_model    TEXT,
      ADD COLUMN IF NOT EXISTS car_number   TEXT;
  `);
}
ensureDriverColumns().catch((e) =>
  console.warn("groups driver columns ensure error:", e?.message)
);

// Indexes for the ride list, "my rides" and member lookups
async function ensureIndexes() {
  await pool.query(`
    CREATE INDEX IF NOT EXISTS groups_departure_idx ON groups (departure_date);
    CREATE INDEX IF NOT EXISTS groups_created_by_idx ON groups (created_by);
    CREATE INDEX IF NOT EXISTS group_members_uid_idx ON group_members (uid);
  `);
}
ensureIndexes().catch((e) => console.warn("index ensure error:", e?.message));
const cleanText = (v, max = 64) => {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : null;
};

// -------------------- Utilities --------------------
function ok(res, data = {}) {
  return res.status(200).json({ ok: true, ...data });
}
function respondError(res, code = 500, message = "internal server error") {
  return res.status(code).json({ ok: false, error: message });
}
function safeInt(v, defVal = null) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : defVal;
}
function validatePreference(pref) {
  const p = String(pref || "").toUpperCase();
  return ["ALL", "FEMALE_ONLY"].includes(p);
}
function normalizeCityName(s) {
  if (!s) return null;
  return String(s).replace(/[^a-zA-Z.\-\s]/g, "").replace(/\s+/g, " ").trim();
}
function createAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRES });
}
// NEW: check if a city string is exactly "Patiala" (case-insensitive)
function isPatialaCity(s) {
  return typeof s === "string" && s.trim().toLowerCase() === "patiala";
}

// -------------------- Auth helpers --------------------
// Refresh tokens are long-lived and must never work as access tokens.
// New ones carry typ:"refresh"; older ones are recognised by their long lifetime.
function isAccessPayload(p) {
  if (p.typ === "refresh") return false;
  if (p.exp && p.iat && p.exp - p.iat > 24 * 60 * 60) return false;
  return true;
}
function createRefreshToken(uid) {
  return jwt.sign(
    { uid, typ: "refresh", jti: crypto.randomBytes(12).toString("hex") },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES }
  );
}
async function issueSession(uid, roll_no) {
  const accessToken = createAccessToken({ uid, roll_no, typ: "access" });
  const refreshToken = createRefreshToken(uid);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
  await pool.query(
    `INSERT INTO refresh_tokens (token, uid, expires_at) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
    [refreshToken, uid, expiresAt]
  );
  return { accessToken, refreshToken };
}

// Input rules shared by register/login
const EMAIL_RE = /^[a-z0-9._%+-]+@thapar\.edu$/;
const NAME_RE = /^[A-Za-z][A-Za-z .'-]{1,59}$/;
const ROLL_RE = /^[0-9]{6,12}$/;
function passwordProblem(pw) {
  if (pw.length < 8) return "password must be at least 8 characters";
  if (pw.length > 72) return "password must be at most 72 characters";
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw))
    return "password must contain at least one letter and one number";
  return null;
}
// Used to keep login timing the same whether or not the email exists
const DUMMY_HASH = "$2b$10$P2unfDgKSy.POpQXyQT4COpa6kl4nVt2IKDvzVl4fCqnq0j8DNrwu";
// Expect Authorization: Bearer <token> with payload { uid, ... }
function requireAuth(req, res, next) {
  try {
    const h = req.headers.authorization || "";
    const [, token] = h.split(" ");
    if (!token) return respondError(res, 401, "auth required");
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload?.uid || !isAccessPayload(payload))
      return respondError(res, 401, "invalid or expired token");
    req.user = { uid: payload.uid };
    next();
  } catch {
    return respondError(res, 401, "invalid or expired token");
  }
}
// Login/register limit per IP. Students on campus Wi-Fi can share one public IP,
// so this is generous; repeated wrong passwords are limited separately below.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: "Too many requests, please try again later." },
});
// Session renewals are counted per session, not per IP: every active student renews
// about every 15 minutes, so a shared IP would lock out the whole campus.
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    crypto.createHash("sha256").update(String(req.body?.refreshToken || req.ip)).digest("hex"),
  message: { ok: false, error: "Too many requests, please try again later." },
});
// Failed logins: max 10 per 15 min for the same IP + email (successful logins don't count)
const loginFailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    `${req.ip}|${String(req.body?.email || "").trim().toLowerCase()}`,
  message: { ok: false, error: "Too many failed login attempts. Try again in 15 minutes." },
});

// -------------------- City CSV Loader --------------------
let CITY_SET = new Set();
(function loadCityList() {
  try {
    const csvPath = path.join(__dirname, "cities", "cities_only.csv");
    const raw = fs.readFileSync(csvPath, "utf-8");
    const lines = raw.split("\n").map((s) => s.trim()).filter(Boolean);
    if (lines[0] && /city/i.test(lines[0])) lines.shift(); // drop header if present
    lines.forEach((c) => CITY_SET.add(c.toLowerCase()));
    console.log("✅ Loaded cities:", CITY_SET.size);
  } catch (e) {
    console.warn("⚠️ City CSV not found. City validation disabled.", e.message);
  }
})();
function isValidCity(c) {
  if (!c) return false;
  if (CITY_SET.size === 0) return true; // fallback if CSV missing
  return CITY_SET.has(c.toLowerCase()) || DEV_ALLOW_UNKNOWN_CITIES;
}

// -------------------- Group Formatting (ROUTE + YEAR + MUTUALS) --------------------
const routeOf = (row) =>
  [row.start, ...(row.stops ? row.stops.split("|") : []), row.dest].filter(Boolean);

// How the viewer is connected to each of these people, LinkedIn-style (max 3 steps):
//   1st = your connection, 2nd = connection of a connection, 3rd = connection of a 2nd
async function connectionsTo(viewer_uid, targetUids) {
  const links = new Map();
  if (!viewer_uid || !targetUids.length) return links;
  const q = `
        WITH RECURSIVE bfs(uid, depth, path) AS (
          -- start from viewer
          SELECT $1::int AS uid, 0 AS depth, ARRAY[$1::int] AS path
          UNION ALL
          -- expand to neighbors (undirected)
          SELECT
            CASE WHEN c.u1 = b.uid THEN c.u2 ELSE c.u1 END AS uid,
            b.depth + 1,
            b.path || CASE WHEN c.u1 = b.uid THEN c.u2 ELSE c.u1 END
          FROM bfs b
          JOIN connections c
            ON (c.u1 = b.uid OR c.u2 = b.uid) AND c.status = 'accepted'
          WHERE b.depth < 3
            AND NOT (CASE WHEN c.u1 = b.uid THEN c.u2 ELSE c.u1 END = ANY(b.path))
        )
        -- shortest path per member (ties broken by path so results are stable)
        SELECT DISTINCT ON (u.uid) u.uid, u.name, b.depth AS degree, b.path
        FROM bfs b
        JOIN users u ON u.uid = b.uid
        WHERE b.depth > 0
          AND b.uid = ANY($2::int[])
        ORDER BY u.uid, b.depth ASC, b.path ASC;
      `;
  const rows = (await pool.query(q, [viewer_uid, targetUids])).rows;

  // Names of the people in between (path = [viewer, ..., member])
  const viaIds = [...new Set(rows.flatMap((r) => (r.path || []).slice(1, -1).map(Number)))];
  const nameById = new Map();
  if (viaIds.length) {
    const n = await pool.query(`SELECT uid, name FROM users WHERE uid = ANY($1::int[])`, [viaIds]);
    n.rows.forEach((x) => nameById.set(Number(x.uid), x.name));
  }

  for (const r of rows) {
    const degree = Number(r.degree);
    const via = (r.path || []).slice(1, -1).map((id) => ({
      uid: Number(id),
      name: nameById.get(Number(id)) || `User #${id}`,
    }));
    const chain = via.map((v) => v.name).join(" → ");
    links.set(Number(r.uid), {
      uid: r.uid,
      name: r.name,
      degree,
      degree_label: ["", "1st", "2nd", "3rd"][degree] || "3rd",
      via, // [] for 1st, [A] for 2nd, [A, B] for 3rd
      degree_desc:
        degree === 1 ? "Your connection" :
        degree === 2 ? `Connection of ${chain}` :
                       `Connected via ${chain}`,
    });
  }
  return links;
}

// Format many rides at once. The number of queries stays the same (at most 3)
// however many rides there are.
async function formatGroups(rows, viewer_uid = null) {
  if (!rows.length) return [];
  const viewer = viewer_uid == null ? null : Number(viewer_uid);

  const m = await pool.query(
    `SELECT gm.gid, gm.uid, u.name, u.gender, u.year
     FROM group_members gm
     LEFT JOIN users u ON u.uid = gm.uid
     WHERE gm.gid = ANY($1::int[])
     ORDER BY gm.gid, gm.uid`,
    [rows.map((r) => r.gid)]
  );
  const membersByGid = new Map();
  for (const { gid, ...person } of m.rows) {
    if (!membersByGid.has(gid)) membersByGid.set(gid, []);
    membersByGid.get(gid).push(person);
  }
  const others = [...new Set(m.rows.map((r) => Number(r.uid)))].filter((u) => u !== viewer);
  const links = await connectionsTo(viewer, others);

  return rows.map((row) => {
    const members = membersByGid.get(row.gid) || [];
    const is_member = viewer != null && members.some((p) => Number(p.uid) === viewer);
    const inRide = is_member || (viewer != null && Number(row.created_by) === viewer);
    const mutual_friends = members
      .map((p) => links.get(Number(p.uid)))
      .filter(Boolean)
      .sort((x, y) => x.degree - y.degree || String(x.name).localeCompare(String(y.name)));
    return {
      gid: row.gid,
      start: row.start,
      dest: row.dest,
      stops: row.stops ? row.stops.split("|") : [],
      route: routeOf(row), // ← array for UI
      departure_date: row.departure_date,
      capacity: row.capacity,
      preference: row.preference,
      created_by: row.created_by,
      driver: {
        name: row.driver_name || null,
        phone: inRide ? row.driver_phone || null : null, // only for people in the ride
        car_model: row.car_model || null,
        car_number: row.car_number || null,
      },
      members, // includes year
      seats_left: Math.max(0, (row.capacity || 0) - members.length),
      mutual_friends, // degrees for viewer→members (with labels)
      mutual_count: mutual_friends.length, // for "X mutual connections" badge
      is_member,
    };
  });
}
async function formatGroupByRow(row, viewer_uid = null) {
  return (await formatGroups([row], viewer_uid))[0];
}

async function genderOf(uid) {
  const r = await pool.query(`SELECT gender FROM users WHERE uid=$1`, [uid]);
  return String(r.rows[0]?.gender || "").toUpperCase();
}

// "Day" searches mean a calendar day in India, whatever timezone the server runs in
const IST_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
function istDayStart(d) {
  return Math.floor((d.getTime() + IST_MS) / DAY_MS) * DAY_MS - IST_MS;
}

// -------------------- Routes --------------------

// Health
app.get("/", (_req, res) => ok(res, { message: "RideShare backend OK" }));

// --------- Cities (optional public endpoints) ---------
app.get("/cities", (_req, res) => {
  const list = Array.from(CITY_SET)
    .sort()
    .map((c) => c.replace(/\b\w/g, (m) => m.toUpperCase()));
  return ok(res, { cities: list });
});
app.get("/cities/search", (req, res) => {
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q) return ok(res, { results: [] });
  const results = Array.from(CITY_SET)
    .filter((c) => c.includes(q))
    .slice(0, 20)
    .map((c) => c.replace(/\b\w/g, (m) => m.toUpperCase()));
  return ok(res, { results });
});

// --------- AUTH ---------
app.post("/register", authLimiter, async (req, res) => {
  try {
    const raw = req.body || {};
    const name = String(raw.name || "").replace(/\s+/g, " ").trim();
    const rollNo = String(raw.rollNo ?? raw.roll_no ?? "").trim();
    const email = String(raw.email || "").trim().toLowerCase();
    const password = String(raw.password || "");
    const gender = raw.gender ? String(raw.gender).trim().toUpperCase() : "";
    const yearRaw = String(raw.year ?? "").trim();
    const year = /^[0-9]+$/.test(yearRaw) ? parseInt(yearRaw, 10) : null;
    const contact_number = raw.contact_number ? String(raw.contact_number).trim() : null;

    const missing = [];
    if (!name) missing.push("name");
    if (!rollNo) missing.push("roll number");
    if (!email) missing.push("email");
    if (!password) missing.push("password");
    if (!gender) missing.push("gender");
    if (!yearRaw) missing.push("year");
    if (missing.length) return respondError(res, 400, `missing: ${missing.join(", ")}`);

    if (!NAME_RE.test(name))
      return respondError(res, 400, "name should be 2-60 letters (spaces, . ' - allowed)");
    if (!ROLL_RE.test(rollNo))
      return respondError(res, 400, "roll number must be 6-12 digits");
    if (!EMAIL_RE.test(email))
      return respondError(res, 400, "please use a valid @thapar.edu email");
    if (!["M", "F"].includes(gender))
      return respondError(res, 400, "gender must be 'M' or 'F'");
    if (year === null || year < 1 || year > 5)
      return respondError(res, 400, "year must be a number from 1 to 5");
    const pwErr = passwordProblem(password);
    if (pwErr) return respondError(res, 400, pwErr);
    if (contact_number && !/^\+?[0-9 \-]{7,20}$/.test(contact_number))
      return respondError(res, 400, "invalid contact number");

    const hashed = await bcrypt.hash(password, 10);
    const r = await pool.query(
      `INSERT INTO users (roll_no, name, email, password, gender, year, contact_number)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING uid, roll_no, name, email, gender, year, contact_number`,
      [rollNo, name, email, hashed, gender, year, contact_number]
    );
    const user = r.rows[0];
    const { accessToken, refreshToken } = await issueSession(user.uid, user.roll_no);
    return res.status(201).json({ ok: true, user, accessToken, refreshToken });
  } catch (err) {
    if (err && err.code === "23505") {
      const which = String(err.constraint || err.detail || "");
      if (/email/i.test(which))
        return respondError(res, 409, "an account with this email already exists");
      if (/roll/i.test(which))
        return respondError(res, 409, "this roll number is already registered");
      return respondError(res, 409, "this roll number or email is already registered");
    }
    console.error("register error:", err);
    return respondError(res, 500, "server error");
  }
});
app.post("/login", authLimiter, loginFailLimiter, async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password)
      return respondError(res, 400, "email and password required");
    if (!EMAIL_RE.test(email))
      return respondError(res, 400, "please use a valid @thapar.edu email");
    if (password.length > 72)
      return respondError(res, 401, "incorrect email or password");

    const r = await pool.query(
      `SELECT uid, roll_no, name, email, password, gender, year, contact_number
       FROM users WHERE email = $1 LIMIT 1`,
      [email]
    );
    const row = r.rows[0];
    // Always run bcrypt so a wrong email takes as long as a wrong password
    const match = await bcrypt.compare(password, row ? row.password : DUMMY_HASH);
    if (!row || !match) return respondError(res, 401, "incorrect email or password");

    const { accessToken, refreshToken } = await issueSession(row.uid, row.roll_no);
    return ok(res, {
      user: {
        uid: row.uid,
        roll_no: row.roll_no,
        name: row.name,
        email: row.email,
        gender: row.gender,
        year: row.year,
        contact_number: row.contact_number,
      },
      accessToken,
      refreshToken,
    });
  } catch (err) {
    console.error("login error:", err);
    return respondError(res, 500, "internal server error");
  }
});

app.post("/token/refresh", refreshLimiter, async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return respondError(res, 400, "refreshToken required");

    let payload;
    try {
      payload = jwt.verify(String(refreshToken), JWT_SECRET);
    } catch {
      return respondError(res, 401, "invalid refresh token");
    }
    if (isAccessPayload(payload))
      return respondError(res, 401, "invalid refresh token");

    const r = await pool.query(
      `SELECT token, uid, expires_at FROM refresh_tokens WHERE token = $1 LIMIT 1`,
      [refreshToken]
    );
    if (r.rowCount === 0)
      return respondError(res, 401, "refresh token not found");
    if (r.rows[0].expires_at && new Date(r.rows[0].expires_at) < new Date())
      return respondError(res, 401, "refresh token expired");

    const u = await pool.query(`SELECT uid, roll_no FROM users WHERE uid = $1`, [r.rows[0].uid]);
    if (!u.rowCount) return respondError(res, 401, "account no longer exists");
    const accessToken = createAccessToken({ uid: u.rows[0].uid, roll_no: u.rows[0].roll_no, typ: "access" });
    return ok(res, { accessToken });
  } catch (err) {
    console.error("refresh token error:", err);
    return respondError(res, 500, "internal server error");
  }
});

app.post("/logout", async (req, res) => {
  try {
    const { refreshToken } = req.body || {};
    if (!refreshToken) return respondError(res, 400, "refreshToken required");
    await pool.query(`DELETE FROM refresh_tokens WHERE token = $1`, [
      refreshToken,
    ]);
    return ok(res, { msg: "logged out" });
  } catch (err) {
    console.error("logout error:", err);
    return respondError(res, 500, "server error");
  }
});

// -------------------- CONNECTIONS (request → accept) --------------------
// Send a connection request. If the other user already sent me one, this accepts it.
app.post("/connections", requireAuth, async (req, res) => {
  try {
    const uid = Number(req.user.uid);
    const other = parseInt(req.body?.other_uid, 10);
    if (!other || other === uid) return respondError(res, 400, "invalid other_uid");

    const u = await pool.query(`SELECT 1 FROM users WHERE uid=$1`, [other]);
    if (!u.rowCount) return respondError(res, 404, "user not found");

    const existing = await pool.query(
      `SELECT id, u1, u2, status FROM connections
       WHERE LEAST(u1,u2)=LEAST($1::int,$2::int) AND GREATEST(u1,u2)=GREATEST($1::int,$2::int)`,
      [uid, other]
    );
    const row = existing.rows[0];

    if (row) {
      if (row.status === "accepted") {
        return ok(res, { status: "accepted", message: "already connected" });
      }
      if (Number(row.u1) === uid) {
        return ok(res, { status: "pending", message: "request already sent" });
      }
      // They had already requested me → accept it
      await pool.query(`UPDATE connections SET status='accepted' WHERE id=$1`, [row.id]);
      return ok(res, { status: "accepted", message: "connection request accepted" });
    }

    await pool.query(
      `INSERT INTO connections (u1, u2, status) VALUES ($1,$2,'pending') ON CONFLICT DO NOTHING`,
      [uid, other]
    );
    return ok(res, { status: "pending", message: "connection request sent" });
  } catch (e) {
    console.error("POST /connections error:", e);
    return respondError(res, 500, "server error");
  }
});

// Accept or decline a request that another user sent me
app.post("/connections/respond", requireAuth, async (req, res) => {
  try {
    const uid = Number(req.user.uid);
    const from = parseInt(req.body?.from_uid, 10);
    const action = String(req.body?.action || "").toLowerCase();
    if (!from || !["accept", "decline"].includes(action)) {
      return respondError(res, 400, "from_uid and action (accept|decline) required");
    }
    const r =
      action === "accept"
        ? await pool.query(
            `UPDATE connections SET status='accepted'
             WHERE u1=$1 AND u2=$2 AND status='pending' RETURNING id`,
            [from, uid]
          )
        : await pool.query(
            `DELETE FROM connections
             WHERE u1=$1 AND u2=$2 AND status='pending' RETURNING id`,
            [from, uid]
          );
    if (!r.rowCount) return respondError(res, 404, "no pending request from this user");
    return ok(res, {
      status: action === "accept" ? "accepted" : "declined",
      message: action === "accept" ? "connection request accepted" : "connection request declined",
    });
  } catch (e) {
    console.error("POST /connections/respond error:", e);
    return respondError(res, 500, "server error");
  }
});

// My accepted connections + pending requests (incoming / outgoing)
app.get("/connections/me", requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const q = `
      SELECT u.uid, u.name, u.gender, u.year, c.status,
             CASE WHEN c.u1=$1 THEN 'outgoing' ELSE 'incoming' END AS direction
      FROM connections c
      JOIN users u ON u.uid = (CASE WHEN c.u1=$1 THEN c.u2 ELSE c.u1 END)
      WHERE c.u1=$1 OR c.u2=$1
      ORDER BY u.name ASC
    `;
    const rows = (await pool.query(q, [uid])).rows || [];
    const pick = ({ uid, name, gender, year }) => ({ uid, name, gender, year });
    return ok(res, {
      connections: rows.filter((r) => r.status === "accepted").map(pick),
      incoming: rows.filter((r) => r.status === "pending" && r.direction === "incoming").map(pick),
      outgoing: rows.filter((r) => r.status === "pending" && r.direction === "outgoing").map(pick),
    });
  } catch (e) {
    console.error("GET /connections/me error:", e);
    return respondError(res, 500, "server error");
  }
});

// NEW: very basic friends-of-friends suggestions
app.get("/connections/suggested", requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;
    const q = `
      WITH neighbors AS (
        SELECT CASE WHEN c.u1=$1 THEN c.u2 ELSE c.u1 END AS uid
        FROM connections c WHERE (c.u1=$1 OR c.u2=$1) AND c.status='accepted'
      ),
      fof AS (
        SELECT DISTINCT CASE WHEN c.u1=n.uid THEN c.u2 ELSE c.u1 END AS uid
        FROM connections c JOIN neighbors n ON (c.u1=n.uid OR c.u2=n.uid) AND c.status='accepted'
      )
      SELECT u.uid, u.name, u.year
      FROM fof JOIN users u ON u.uid=fof.uid
      WHERE u.uid<>$1
        AND u.uid NOT IN (SELECT uid FROM neighbors)
      LIMIT 20
    `;
    const r = await pool.query(q, [uid]);
    return ok(res, { suggested: r.rows || [] });
  } catch (e) {
    console.error("GET /connections/suggested error:", e);
    return respondError(res, 500, "server error");
  }
});

// --------- TRIPS / GROUPS ---------

// Create Trip (start OR destination must be "Patiala")
app.post("/create-trip", requireAuth, async (req, res) => {
  const creator_uid = req.user && req.user.uid;
  try {
    const raw = req.body || {};

    const startNorm = normalizeCityName(raw.start);
    const destNorm  = normalizeCityName(raw.dest);
    if (!creator_uid || !startNorm || !destNorm)
      return respondError(res, 400, "authenticated user, start and dest required");
    if (!isValidCity(startNorm))
      return respondError(res, 400, "Invalid start city");
    if (!isValidCity(destNorm))
      return respondError(res, 400, "Invalid destination city");

    // stops sanitize + validate + de-dup + exclude start/dest
    let stopsStr = null;
    const sLower = startNorm.toLowerCase(), dLower = destNorm.toLowerCase();
    const seen = new Set();
    const rawStops = Array.isArray(raw.stops)
      ? raw.stops
      : typeof raw.stops === "string"
      ? raw.stops.split(",")
      : [];
    const cleanedStops = rawStops
      .map(normalizeCityName)
      .filter((x) => x && isValidCity(x))
      .filter((x) => {
        const v = x.toLowerCase();
        if (v === sLower || v === dLower) return false;
        if (seen.has(v)) return false;
        seen.add(v);
        return true;
      });
    if (cleanedStops.length) stopsStr = cleanedStops.join("|");

    // 🔴 RULE: start OR destination must be Patiala (stops don't count)
    const startIsPatiala = isPatialaCity(startNorm);
    const destIsPatiala  = isPatialaCity(destNorm);
    if (!(startIsPatiala || destIsPatiala)) {
      return respondError(res, 400, "either start or destination must be Patiala");
    }

    const capacity   = safeInt(raw.capacity, 4);
    const preference = raw.preference ? String(raw.preference).toUpperCase() : "ALL";
    const departure  = raw.departure ? new Date(raw.departure) : null;
    if (departure && isNaN(departure.getTime()))
      return respondError(res, 400, "choose a valid date and time");
    if (departure && departure.getTime() < Date.now())
      return respondError(res, 400, "choose a departure time that hasn't passed");
    const auto_join_creator = raw.auto_join_creator === false ? false : true;
    const driver_name  = cleanText(raw.driver_name);
    const driver_phone = cleanText(raw.driver_phone, 20);
    const car_model    = cleanText(raw.car_model);
    const car_number   = cleanText(raw.car_number, 20)?.toUpperCase() || null;
    if (driver_phone && !/^\+?[0-9 \-]{7,20}$/.test(driver_phone))
      return respondError(res, 400, "invalid driver phone number");

    if (!validatePreference(preference))
      return respondError(res, 400, "invalid preference");

    // FEMALE_ONLY guard: only female users may create such groups
    if (preference === "FEMALE_ONLY") {
      const ug = await pool.query(`SELECT gender FROM users WHERE uid=$1`, [creator_uid]);
      const g  = (ug.rows?.[0]?.gender || "").toUpperCase();
      if (g !== "F") {
        return respondError(res, 403, "only female users can create FEMALE_ONLY groups");
      }
    }

    if (capacity <= 0 || capacity > 200)
      return respondError(res, 400, "capacity must be between 1 and 200");

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const insertQ = `
        INSERT INTO groups (start, dest, stops, departure_date, capacity, preference, created_by,
                            driver_name, driver_phone, car_model, car_number)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`;
      const r = await client.query(insertQ, [
        startNorm, destNorm, stopsStr, departure, capacity, preference, creator_uid,
        driver_name, driver_phone, car_model, car_number,
      ]);
      const g = r.rows[0];

      if (auto_join_creator) {
        await client.query(
          `INSERT INTO group_members (gid, uid) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
          [g.gid, creator_uid]
        );
      }
      await client.query("COMMIT");

      const formatted = await formatGroupByRow(g, creator_uid);
      return ok(res, { gid: g.gid, group: formatted });
    } catch (tErr) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("create-trip tx error:", tErr);
      return respondError(res, 500, "could not create group");
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("create-trip outer error:", err);
    return respondError(res, 500, "internal server error");
  }
});

// Group Details (with LinkedIn-style mutuals)
app.get("/groups/:gid", requireAuth, async (req, res) => {
  try {
    const gid = safeInt(req.params.gid, null);
    if (!gid) return respondError(res, 400, "invalid gid");

    const r = await pool.query(`SELECT * FROM groups WHERE gid = $1 LIMIT 1`, [gid]);
    if (r.rowCount === 0) return respondError(res, 404, "group not found");

    const group = await formatGroupByRow(r.rows[0], req.user.uid);
    // Women-only rides look "not found" to anyone else who isn't already in them
    if (
      String(group.preference).toUpperCase() === "FEMALE_ONLY" &&
      !group.is_member &&
      Number(group.created_by) !== Number(req.user.uid) &&
      (await genderOf(req.user.uid)) !== "F"
    )
      return respondError(res, 404, "group not found");
    return ok(res, { group });
  } catch (e) {
    console.error("/groups/:gid error:", e);
    return respondError(res, 500, "internal server error");
  }
});

// Search rides. Upcoming only, unless a departure time is given.
// Women-only rides are shown only to women.
app.post("/search-groups", requireAuth, async (req, res) => {
  try {
    const viewer_uid = req.user.uid;
    const { start, dest, preference, max_size, departure, scope, time_window_mins } = req.body || {};
    const startTerm = normalizeCityName(start)?.toLowerCase() || null;
    const destTerm = normalizeCityName(dest)?.toLowerCase() || null;

    const where = [];
    const params = [];
    const add = (sql, value) => { params.push(value); where.push(sql.replace("?", `$${params.length}`)); };

    const pref = preference ? String(preference).toUpperCase() : null;
    if (pref && validatePreference(pref)) add("preference = ?", pref);
    if (safeInt(max_size, null)) add("capacity >= ?", safeInt(max_size, 1));
    if ((await genderOf(viewer_uid)) !== "F") where.push("COALESCE(preference, 'ALL') <> 'FEMALE_ONLY'");

    const wanted = departure ? new Date(departure) : null;
    if (wanted && !isNaN(wanted.getTime())) {
      let from, to;
      if (String(scope || "").toLowerCase() === "day") {
        from = istDayStart(wanted);
        to = from + DAY_MS - 1;
      } else {
        const mins = parseInt(time_window_mins, 10);
        const windowMs = (mins > 0 ? Math.min(mins, 7 * 24 * 60) : 60) * 60 * 1000;
        from = wanted.getTime() - windowMs;
        to = wanted.getTime() + windowMs;
      }
      add("departure_date >= ?", new Date(from));
      add("departure_date <= ?", new Date(to));
    } else {
      where.push("(departure_date IS NULL OR departure_date >= now())");
    }

    // The start must come before the destination along the route (stops count)
    const route = `(ARRAY[lower(start)] || COALESCE(string_to_array(NULLIF(lower(stops), ''), '|'), '{}') || ARRAY[lower(dest)])`;
    if (startTerm) add(`array_position(${route}, ?) IS NOT NULL`, startTerm);
    if (destTerm) add(`array_position(${route}, ?) IS NOT NULL`, destTerm);
    if (startTerm && destTerm) {
      params.push(startTerm, destTerm);
      where.push(`array_position(${route}, $${params.length - 1}) < array_position(${route}, $${params.length})`);
    }

    const r = await pool.query(
      `SELECT * FROM groups WHERE ${where.join(" AND ")}
       ORDER BY departure_date NULLS LAST, gid DESC LIMIT 500`,
      params
    );
    return ok(res, { groups: await formatGroups(r.rows, viewer_uid) });
  } catch (e) {
    console.error("/search-groups error:", e);
    return respondError(res, 500, "internal server error");
  }
});

// Join Group (block creator; FemaleOnly blocks M; capacity check)
app.post("/join-group", requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const gidInt = safeInt(req.body?.gid, null);
  if (!gidInt) return respondError(res, 400, "invalid gid");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const gq = await client.query(
      `SELECT gid, capacity, preference, created_by, departure_date 
       FROM groups 
       WHERE gid = $1 FOR UPDATE`,
      [gidInt]
    );
    if (gq.rowCount === 0) {
      await client.query("ROLLBACK");
      return respondError(res, 404, "group not found");
    }

    const leaves = gq.rows[0].departure_date;
    if (leaves && new Date(leaves).getTime() < Date.now()) {
      await client.query("ROLLBACK");
      return respondError(res, 400, "this ride has already left");
    }

    // creator cannot join own group
    if (Number(gq.rows[0].created_by) === Number(uid)) {
      await client.query("ROLLBACK");
      return respondError(res, 400, "this is your own ride, so you're already in it");
    }

    // FemaleOnly: only women can join
    const pref = String(gq.rows[0].preference || "ALL").toUpperCase();
    if (pref === "FEMALE_ONLY") {
      const ug = await client.query(`SELECT gender FROM users WHERE uid=$1`, [
        uid,
      ]);
      if ((ug.rows[0]?.gender || "").toUpperCase() !== "F") {
        await client.query("ROLLBACK");
        return respondError(res, 403, "this ride is for women only");
      }
    }

    // capacity check
    const membersRes = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM group_members WHERE gid = $1`,
      [gidInt]
    );
    const cnt = membersRes.rows[0]?.cnt || 0;
    if (cnt >= gq.rows[0].capacity) {
      await client.query("ROLLBACK");
      return respondError(res, 400, "group full");
    }

    // already a member?
    const already = await client.query(
      `SELECT 1 FROM group_members WHERE gid=$1 AND uid=$2 LIMIT 1`,
      [gidInt, uid]
    );
    if (already.rowCount > 0) {
      await client.query("ROLLBACK");
      return respondError(res, 400, "you've already joined this ride");
    }

    await client.query(
      `INSERT INTO group_members (gid, uid) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [gidInt, uid]
    );

    await client.query("COMMIT");

    const g2 = await pool.query(`SELECT * FROM groups WHERE gid=$1`, [gidInt]);
    const formatted = await formatGroupByRow(g2.rows[0], uid);
    return ok(res, { group: formatted });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("join-group error:", err);
    return respondError(res, 500, "server error");
  } finally {
    client.release();
  }
});

// NEW: Leave Group (member can leave; creator cannot)
app.post("/leave-group", requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const gid = safeInt(req.body?.gid, null);
  if (!gid) return respondError(res, 400, "invalid gid");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // verify group + creator
    const gq = await client.query(
      `SELECT gid, created_by FROM groups WHERE gid=$1 FOR UPDATE`,
      [gid]
    );
    if (gq.rowCount === 0) {
      await client.query("ROLLBACK");
      return respondError(res, 404, "group not found");
    }
    if (Number(gq.rows[0].created_by) === Number(uid)) {
      await client.query("ROLLBACK");
      return respondError(res, 400, "you're offering this ride, so delete it instead of leaving");
    }

    // if not a member, idempotent success
    const isMem = await client.query(
      `SELECT 1 FROM group_members WHERE gid=$1 AND uid=$2 LIMIT 1`,
      [gid, uid]
    );
    if (isMem.rowCount === 0) {
      await client.query("ROLLBACK");
      return ok(res, { left: true });
    }

    await client.query(`DELETE FROM group_members WHERE gid=$1 AND uid=$2`, [
      gid,
      uid,
    ]);

    await client.query("COMMIT");

    // latest formatted group (optional for UI)
    const g2 = await pool.query(`SELECT * FROM groups WHERE gid=$1`, [gid]);
    if (g2.rowCount) {
      const formatted = await formatGroupByRow(g2.rows[0], uid);
      return ok(res, { left: true, group: formatted });
    }
    return ok(res, { left: true });
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("leave-group error:", e);
    return respondError(res, 500, "server error");
  } finally {
    client.release();
  }
});

// DELETE GROUP (creator-only)
app.delete("/groups/:gid", requireAuth, async (req, res) => {
  const uid = req.user.uid;
  const gid = safeInt(req.params.gid, null);
  if (!gid) return respondError(res, 400, "invalid gid");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const gq = await client.query(
      `SELECT gid, created_by FROM groups WHERE gid=$1 FOR UPDATE`,
      [gid]
    );
    if (gq.rowCount === 0) {
      await client.query("ROLLBACK");
      return respondError(res, 404, "group not found");
    }
    if (Number(gq.rows[0].created_by) !== Number(uid)) {
      await client.query("ROLLBACK");
      return respondError(res, 403, "only the person offering this ride can delete it");
    }

    await client.query(`DELETE FROM group_members WHERE gid=$1`, [gid]);
    await client.query(`DELETE FROM groups WHERE gid=$1`, [gid]);

    await client.query("COMMIT");
    return ok(res, { deleted: true });
  } catch (e) {
    await client.query("ROLLBACK").catch(()=>{});
    console.error("DELETE /groups/:gid error:", e);
    return respondError(res, 500, "server error");
  } finally {
    client.release();
  }
});

// My rides (created/joined; upcoming/past)
app.get("/my-rides", requireAuth, async (req, res) => {
  try {
    const uid = req.user.uid;

    // created groups
    const createdRes = await pool.query(
      `SELECT * FROM groups WHERE created_by=$1 ORDER BY departure_date NULLS LAST, gid DESC`,
      [uid]
    );
    const created = await formatGroups(createdRes.rows, uid);

    // joined groups
    const joinedGidsRes = await pool.query(
      `SELECT gid FROM group_members WHERE uid=$1 ORDER BY gid DESC`,
      [uid]
    );
    const joinedGids = joinedGidsRes.rows.map((r) => r.gid);
    let joined = [];
    if (joinedGids.length) {
      const jRes = await pool.query(
        `SELECT * FROM groups WHERE gid = ANY($1::int[]) ORDER BY departure_date NULLS LAST, gid DESC`,
        [joinedGids]
      );
      joined = await formatGroups(jRes.rows, uid);
    }

    const now = Date.now();
    function split(arr) {
      const out = { upcoming: [], past: [] };
      for (const g of arr) {
        const t = g.departure_date ? new Date(g.departure_date).getTime() : null;
        if (t && t >= now) out.upcoming.push(g);
        else out.past.push(g);
      }
      return out;
    }

    return ok(res, {
      created: split(created),
      joined: split(joined),
    });
  } catch (e) {
    console.error("/my-rides error:", e);
    return respondError(res, 500, "internal server error");
  }
});

// -------------------- Start --------------------
app.listen(PORT, () => {
  console.log(`✅ RideShare backend listening on http://localhost:${PORT}`);
});
