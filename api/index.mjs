// server/app.ts
import cookieParser from "cookie-parser";
import cors from "cors";
import express6 from "express";
import fs from "fs";
import helmet from "helmet";
import multer2 from "multer";
import path from "path";

// server/config/db.ts
import dns from "dns";
import mongoose from "mongoose";

// server/config/env.ts
import dotenv from "dotenv";
import crypto from "crypto";
dotenv.config();
var nodeEnv = process.env.NODE_ENV || "development";
var isVercel = Boolean(process.env.VERCEL);
var isProd = nodeEnv === "production" || isVercel;
var rawJwtSecret = process.env.JWT_SECRET?.trim() || "";
var rawMongoUri = process.env.MONGODB_URI?.trim() || "";
var configErrors = [];
if (isProd && rawJwtSecret.length < 32) {
  configErrors.push("JWT_SECRET must be set to a random string of at least 32 characters in production.");
}
if (isVercel && !rawMongoUri) {
  configErrors.push("MONGODB_URI environment variable is missing.");
}
var fallbackSecret = crypto.randomBytes(32).toString("hex");
var configuredOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim()).filter(Boolean);
if (process.env.VERCEL_URL) {
  configuredOrigins.push(`https://${process.env.VERCEL_URL}`);
}
if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
  configuredOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
}
var env = {
  port: Number(process.env.PORT) || 5e3,
  nodeEnv,
  isProd,
  isVercel,
  configErrors,
  mongodbUri: rawMongoUri || "mongodb://127.0.0.1:27017/markus_v27",
  jwtSecret: rawJwtSecret.length >= 32 ? rawJwtSecret : fallbackSecret,
  clientOrigins: Array.from(new Set(configuredOrigins)),
  cookieSecure: process.env.COOKIE_SECURE === "true" || isVercel,
  seedSuperAdminEmail: (process.env.SEED_SUPER_ADMIN_EMAIL || "dharanesh@admin.com").trim().toLowerCase(),
  seedSuperAdminPassword: process.env.SEED_SUPER_ADMIN_PASSWORD || "dharanesh@9090"
};

// server/config/db.ts
mongoose.set("sanitizeFilter", true);
async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  try {
    return await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8e3
    });
  } catch (err) {
    const code = err?.code;
    const syscall = err?.syscall;
    if (env.mongodbUri.startsWith("mongodb+srv://") && (syscall === "querySrv" || code === "EBADRESP" || code === "ETIMEOUT" || code === "ECONNREFUSED")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      return await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 1e4
      });
    }
    throw err;
  }
}

// server/middleware/rateLimit.ts
import { rateLimit } from "express-rate-limit";
var loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: env.nodeEnv === "test" ? 200 : 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait 15 minutes before trying again." }
});
var apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1e3,
  max: env.nodeEnv === "test" ? 2e3 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests from this IP. Please try again later." }
});

// server/routes/adminEvents.ts
import express from "express";
import mongoose4, { Types } from "mongoose";
import { z as z2 } from "zod";

// server/middleware/auth.ts
import jwt from "jsonwebtoken";

// server/models/User.ts
import mongoose2, { Schema } from "mongoose";
var userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["super_admin", "coordinator"], required: true },
    assignedEventSlug: { type: String, default: null, trim: true, lowercase: true },
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);
userSchema.index({ role: 1, assignedEventSlug: 1 });
var User = mongoose2.model("User", userSchema);

// server/middleware/auth.ts
var ADMIN_AUTH_COOKIE_NAME = "markus_admin_auth";
var COORD_AUTH_COOKIE_NAME = "markus_coord_auth";
function isHttpsRequest(req) {
  return env.cookieSecure || req.secure || req.headers["x-forwarded-proto"] === "https";
}
function getCookieNameForRole(role) {
  return role === "super_admin" ? ADMIN_AUTH_COOKIE_NAME : COORD_AUTH_COOKIE_NAME;
}
function getRequestedPortal(req) {
  const headerVal = String(req.headers["x-portal-mode"] || "").toLowerCase().trim();
  if (headerVal === "admin" || headerVal === "coordinator") {
    return headerVal;
  }
  return null;
}
function signAuthToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion
    },
    env.jwtSecret,
    {
      algorithm: "HS256",
      expiresIn: "8h"
    }
  );
}
function setAuthCookie(res, req, token, role) {
  res.cookie(getCookieNameForRole(role), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 8 * 60 * 60 * 1e3
  });
}
function clearAuthCookie(res, req, portal) {
  const opts = {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/"
  };
  if (!portal || portal === "admin") {
    res.clearCookie(ADMIN_AUTH_COOKIE_NAME, opts);
  }
  if (!portal || portal === "coordinator") {
    res.clearCookie(COORD_AUTH_COOKIE_NAME, opts);
  }
}
async function requireAuth(req, res, next) {
  try {
    const portal = getRequestedPortal(req);
    const token = portal === "admin" ? req.cookies?.[ADMIN_AUTH_COOKIE_NAME] : portal === "coordinator" ? req.cookies?.[COORD_AUTH_COOKIE_NAME] : req.cookies?.[ADMIN_AUTH_COOKIE_NAME] || req.cookies?.[COORD_AUTH_COOKIE_NAME];
    if (!token || typeof token !== "string") {
      res.status(401).json({ error: "Authentication required. Please sign in again." });
      return;
    }
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    if (!payload?.sub) {
      res.status(401).json({ error: "Invalid session token." });
      return;
    }
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
      clearAuthCookie(res, req, portal);
      res.status(401).json({ error: "Session expired or account deactivated." });
      return;
    }
    if (portal === "admin" && user.role !== "super_admin") {
      res.status(403).json({ error: "Access denied. Event Coordinators cannot access the Admin portal." });
      return;
    }
    if (portal === "coordinator" && user.role !== "coordinator") {
      res.status(403).json({ error: "Access denied. Only Event Coordinators can access the Coordinator portal." });
      return;
    }
    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      assignedEventSlug: user.assignedEventSlug,
      mustChangePassword: user.mustChangePassword,
      isActive: user.isActive
    };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired authentication session." });
  }
}
function requireSuperAdmin(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (req.user.role !== "super_admin") {
    res.status(403).json({ error: "Forbidden: Super Admin privileges are required." });
    return;
  }
  next();
}
function requireEventAccess(req, res, next) {
  if (!req.user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  if (req.user.role === "super_admin") {
    next();
    return;
  }
  const targetSlug = String(req.params.slug || "").toLowerCase().trim();
  if (req.user.role === "coordinator" && req.user.assignedEventSlug === targetSlug) {
    next();
    return;
  }
  res.status(403).json({ error: "Forbidden: You do not have access to this event." });
}

// server/middleware/csrf.ts
import crypto2 from "crypto";
var CSRF_COOKIE_NAME = "markus_csrf";
var SAFE_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD", "OPTIONS"]);
function issueCsrfToken(req, res) {
  const existing = req.cookies?.[CSRF_COOKIE_NAME];
  const token = typeof existing === "string" && /^[a-f0-9]{64}$/.test(existing) ? existing : crypto2.randomBytes(32).toString("hex");
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: "lax",
    secure: isHttpsRequest(req),
    path: "/",
    maxAge: 8 * 60 * 60 * 1e3
  });
  return token;
}
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }
  const origin = req.headers.origin;
  if (origin) {
    const host = req.get("x-forwarded-host") || req.get("host");
    const allowed = new Set(env.clientOrigins);
    if (host) {
      allowed.add(`${req.protocol}://${host}`);
      allowed.add(`https://${host}`);
    }
    if (!allowed.has(origin)) {
      res.status(403).json({ error: "Forbidden: Invalid request origin." });
      return;
    }
  }
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers["x-csrf-token"];
  if (typeof cookieToken !== "string" || typeof headerToken !== "string" || cookieToken.length !== 64 || headerToken.length !== 64) {
    res.status(403).json({ error: "Invalid or missing CSRF token." });
    return;
  }
  const cookieBuf = Buffer.from(cookieToken, "utf8");
  const headerBuf = Buffer.from(headerToken, "utf8");
  if (cookieBuf.length !== headerBuf.length || !crypto2.timingSafeEqual(cookieBuf, headerBuf)) {
    res.status(403).json({ error: "CSRF token mismatch." });
    return;
  }
  next();
}

// server/models/Event.ts
import mongoose3, { Schema as Schema2 } from "mongoose";
var eventSchema = new Schema2(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    accent: { type: String, enum: ["coral", "teal", "purple", "amber"], default: "coral" },
    icon: { type: String, required: true, trim: true, maxlength: 10 },
    visualLabel: { type: String, default: "", trim: true, maxlength: 60 },
    order: { type: Number, default: 0 },
    intro: { type: String, default: "", trim: true, maxlength: 600 },
    coordinators: {
      staff: { type: [String], default: [] },
      students: { type: [String], default: [] }
    },
    registrationOpen: { type: Boolean, default: false },
    googleFormUrl: { type: String, default: "", trim: true, maxlength: 500 },
    closingDate: { type: String, default: null, trim: true, maxlength: 120 },
    paymentInstructions: { type: String, default: null, trim: true, maxlength: 600 },
    content: {
      about: {
        overview: { type: String, default: "", trim: true, maxlength: 2e3 },
        description: { type: String, default: "", trim: true, maxlength: 4e3 },
        importantInfo: { type: String, default: "", trim: true, maxlength: 2e3 }
      },
      rules: {
        guidelines: { type: String, default: "", trim: true, maxlength: 3e3 },
        rulesList: { type: [String], default: [] },
        participationInstructions: { type: String, default: "", trim: true, maxlength: 2e3 }
      },
      eligibility: {
        criteria: { type: String, default: "", trim: true, maxlength: 2e3 },
        participationType: {
          type: String,
          enum: ["", "Individual", "Team", "Individual or Team"],
          default: ""
        },
        maxTeamSize: { type: Number, default: null, min: 1, max: 50 },
        otherRequirements: { type: String, default: "", trim: true, maxlength: 2e3 }
      },
      rounds: {
        numberOfRounds: { type: Number, default: null, min: 1, max: 20 },
        roundDescriptions: { type: String, default: "", trim: true, maxlength: 4e3 },
        judgingCriteria: { type: String, default: "", trim: true, maxlength: 3e3 },
        evaluationProcedures: { type: String, default: "", trim: true, maxlength: 3e3 },
        scoringDetails: { type: String, default: "", trim: true, maxlength: 2e3 }
      }
    },
    updatedBy: { type: Schema2.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);
eventSchema.index({ order: 1 });
var Event = mongoose3.model("Event", eventSchema);

// server/utils/validation.ts
import { z } from "zod";
function isValidHttpUrl(val) {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
function isValidTelHref(val) {
  return /^tel:\+?[0-9\-\s]{6,25}$/.test(val.trim());
}
var optionalUrlSchema = z.string().trim().max(500).refine(isValidHttpUrl, { message: "URL must start with https:// or http://" });
var loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").max(160).transform((s) => s.toLowerCase()),
  password: z.string().min(1, "Password is required").max(128),
  portal: z.enum(["admin", "coordinator"]).optional().default("admin")
});
var changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(128),
  newPassword: z.string().min(8, "New password must be at least 8 characters long").max(128).regex(/[A-Za-z]/, "New password must include at least one letter").regex(/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, "New password must include at least one number or special character")
});
var createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(160).transform((s) => s.toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["super_admin", "coordinator"]),
  assignedEventSlug: z.string().trim().lowercase().max(80).nullable().optional(),
  isActive: z.boolean().optional().default(true)
});
var updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(["super_admin", "coordinator"]).optional(),
  assignedEventSlug: z.string().trim().lowercase().max(80).nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).max(128).optional()
});
var eventContentSchema = z.object({
  about: z.object({
    overview: z.string().trim().max(2e3).optional(),
    description: z.string().trim().max(4e3).optional(),
    importantInfo: z.string().trim().max(2e3).optional()
  }).optional(),
  rules: z.object({
    guidelines: z.string().trim().max(3e3).optional(),
    rulesList: z.array(z.string().trim().max(400)).max(50).optional(),
    participationInstructions: z.string().trim().max(2e3).optional()
  }).optional(),
  eligibility: z.object({
    criteria: z.string().trim().max(2e3).optional(),
    participationType: z.enum(["", "Individual", "Team", "Individual or Team"]).optional(),
    maxTeamSize: z.number().int().min(1).max(50).nullable().optional(),
    otherRequirements: z.string().trim().max(2e3).optional()
  }).optional(),
  rounds: z.object({
    numberOfRounds: z.number().int().min(1).max(20).nullable().optional(),
    roundDescriptions: z.string().trim().max(4e3).optional(),
    judgingCriteria: z.string().trim().max(3e3).optional(),
    evaluationProcedures: z.string().trim().max(3e3).optional(),
    scoringDetails: z.string().trim().max(2e3).optional()
  }).optional()
});
var createEventSchema = z.object({
  slug: z.string().trim().toLowerCase().min(2).max(80).regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  title: z.string().trim().min(2).max(120),
  accent: z.enum(["coral", "teal", "purple", "amber"]).default("coral"),
  icon: z.string().trim().min(1).max(10),
  visualLabel: z.string().trim().max(60).optional().default(""),
  order: z.number().int().min(0).max(999).optional(),
  intro: z.string().trim().max(600).optional().default(""),
  coordinators: z.object({
    staff: z.array(z.string().trim().max(120)).max(30).default([]),
    students: z.array(z.string().trim().max(120)).max(30).default([])
  }).optional(),
  registrationOpen: z.boolean().optional().default(false),
  googleFormUrl: optionalUrlSchema.optional().default(""),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional(),
  content: eventContentSchema.optional()
});
var updateEventSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  accent: z.enum(["coral", "teal", "purple", "amber"]).optional(),
  icon: z.string().trim().min(1).max(10).optional(),
  visualLabel: z.string().trim().max(60).optional(),
  order: z.number().int().min(0).max(999).optional(),
  intro: z.string().trim().max(600).optional(),
  coordinators: z.object({
    staff: z.array(z.string().trim().max(120)).max(30),
    students: z.array(z.string().trim().max(120)).max(30)
  }).optional(),
  registrationOpen: z.boolean().optional(),
  googleFormUrl: optionalUrlSchema.optional(),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional(),
  content: eventContentSchema.optional()
});
var updateRegistrationSchema = z.object({
  registrationOpen: z.boolean().optional(),
  googleFormUrl: optionalUrlSchema.optional(),
  closingDate: z.string().trim().max(120).nullable().optional(),
  paymentInstructions: z.string().trim().max(600).nullable().optional()
});
var updateSettingsSchema = z.object({
  symposiumSchedule: z.object({
    date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format").refine((val) => {
      const [y, m, d] = val.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    }, "Please provide a valid calendar date"),
    time: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in 24-hour HH:MM format")
  }).optional(),
  contacts: z.array(
    z.object({
      name: z.string().trim().min(1).max(120),
      role: z.string().trim().min(1).max(120),
      phoneDisplay: z.string().trim().min(5).max(40),
      phoneHref: z.string().trim().max(50).refine(isValidTelHref, { message: "Phone link must start with tel: followed by digits" }),
      email: z.string().trim().email().max(160).or(z.literal("")).optional().default(""),
      accent: z.enum(["teal", "terracotta", "purple"]).default("teal")
    })
  ).max(20).optional(),
  departmentContact: z.object({
    email: z.string().trim().email().max(160).or(z.literal("")).optional(),
    phone: z.string().trim().max(40).optional(),
    address: z.string().trim().max(300).optional(),
    note: z.string().trim().max(300).optional()
  }).optional(),
  socialLinks: z.object({
    instagram: optionalUrlSchema.optional(),
    linkedin: optionalUrlSchema.optional()
  }).optional()
});

// server/routes/adminEvents.ts
var router = express.Router();
var REOPEN_FORBIDDEN_MESSAGE = "You do not have permission to reopen event registration. Please contact the Super Admin.";
function serializeAdminEvent(ev) {
  return {
    id: String(ev._id),
    slug: ev.slug,
    title: ev.title,
    accent: ev.accent,
    icon: ev.icon,
    visualLabel: ev.visualLabel,
    order: ev.order,
    intro: ev.intro,
    coordinators: ev.coordinators,
    registrationOpen: ev.registrationOpen,
    googleFormUrl: ev.googleFormUrl,
    closingDate: ev.closingDate,
    paymentInstructions: ev.paymentInstructions,
    content: ev.content,
    updatedAt: ev.updatedAt
  };
}
router.use(requireAuth);
router.use((req, res, next) => {
  if (req.user?.role === "coordinator" && req.user.mustChangePassword) {
    res.status(403).json({
      error: "Password change required. Please change your default password before accessing your event panel."
    });
    return;
  }
  next();
});
router.get("/", async (req, res, next) => {
  try {
    if (req.user.role === "super_admin") {
      const events = await Event.find().sort({ order: 1, createdAt: 1 });
      res.json({ events: events.map(serializeAdminEvent) });
      return;
    }
    if (!req.user.assignedEventSlug) {
      res.json({ events: [] });
      return;
    }
    const event = await Event.findOne({ slug: req.user.assignedEventSlug });
    res.json({ events: event ? [serializeAdminEvent(event)] : [] });
  } catch (err) {
    next(err);
  }
});
router.get("/:slug", requireEventAccess, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase().trim();
    const event = await Event.findOne({ slug });
    if (!event) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    res.json({ event: serializeAdminEvent(event) });
  } catch (err) {
    next(err);
  }
});
router.post("/", requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid event data." });
      return;
    }
    const data = parsed.data;
    const existing = await Event.findOne({ slug: data.slug });
    if (existing) {
      res.status(409).json({ error: "An event with this slug already exists." });
      return;
    }
    if (data.registrationOpen && !data.googleFormUrl.trim()) {
      res.status(400).json({ error: "A valid Google Forms URL is required to enable registration." });
      return;
    }
    const maxOrderDoc = await Event.findOne().sort({ order: -1 }).select("order");
    const nextOrder = data.order ?? (maxOrderDoc?.order ?? 0) + 1;
    const created = await Event.create({
      slug: data.slug,
      title: data.title,
      accent: data.accent,
      icon: data.icon,
      visualLabel: data.visualLabel,
      order: nextOrder,
      intro: data.intro,
      coordinators: data.coordinators ?? { staff: [], students: [] },
      registrationOpen: data.registrationOpen,
      googleFormUrl: data.googleFormUrl,
      closingDate: data.closingDate ?? null,
      paymentInstructions: data.paymentInstructions ?? null,
      content: {
        about: {
          overview: data.content?.about?.overview ?? "",
          description: data.content?.about?.description ?? "",
          importantInfo: data.content?.about?.importantInfo ?? ""
        },
        rules: {
          guidelines: data.content?.rules?.guidelines ?? "",
          rulesList: data.content?.rules?.rulesList ?? [],
          participationInstructions: data.content?.rules?.participationInstructions ?? ""
        },
        eligibility: {
          criteria: data.content?.eligibility?.criteria ?? "",
          participationType: data.content?.eligibility?.participationType ?? "",
          maxTeamSize: data.content?.eligibility?.maxTeamSize ?? null,
          otherRequirements: data.content?.eligibility?.otherRequirements ?? ""
        },
        rounds: {
          numberOfRounds: data.content?.rounds?.numberOfRounds ?? null,
          roundDescriptions: data.content?.rounds?.roundDescriptions ?? "",
          judgingCriteria: data.content?.rounds?.judgingCriteria ?? "",
          evaluationProcedures: data.content?.rounds?.evaluationProcedures ?? "",
          scoringDetails: data.content?.rounds?.scoringDetails ?? ""
        }
      },
      updatedBy: new Types.ObjectId(req.user.id)
    });
    res.status(201).json({ event: serializeAdminEvent(created) });
  } catch (err) {
    next(err);
  }
});
var bulkRegistrationSchema = z2.object({
  registrationOpen: z2.boolean()
});
router.patch("/bulk-registration", requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = bulkRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid bulk registration payload." });
      return;
    }
    const { registrationOpen } = parsed.data;
    const userId = new Types.ObjectId(req.user.id);
    if (!registrationOpen) {
      const result = await Event.updateMany({}, { $set: { registrationOpen: false, updatedBy: userId } });
      const allEvents = await Event.find().sort({ order: 1, createdAt: 1 });
      res.json({
        events: allEvents.map(serializeAdminEvent),
        updatedCount: result.modifiedCount,
        skippedEvents: [],
        message: "Registration has been turned OFF for all events."
      });
      return;
    }
    const allBefore = await Event.find().sort({ order: 1, createdAt: 1 });
    const eligibleSlugs = [];
    const skippedEvents = [];
    for (const ev of allBefore) {
      if (ev.googleFormUrl && ev.googleFormUrl.trim()) {
        eligibleSlugs.push(ev.slug);
      } else {
        skippedEvents.push(ev.title);
      }
    }
    if (eligibleSlugs.length === 0) {
      res.status(400).json({
        error: "No events have a Google Forms registration URL yet. Add a form URL to at least one event first."
      });
      return;
    }
    await Event.updateMany(
      { slug: mongoose4.trusted({ $in: eligibleSlugs }) },
      { $set: { registrationOpen: true, updatedBy: userId } }
    );
    const allAfter = await Event.find().sort({ order: 1, createdAt: 1 });
    const message = skippedEvents.length > 0 ? `Registration turned ON for ${eligibleSlugs.length} event(s). Skipped ${skippedEvents.length} event(s) missing a Google Form URL: ${skippedEvents.join(", ")}.` : `Registration has been turned ON for all ${eligibleSlugs.length} events.`;
    res.json({
      events: allAfter.map(serializeAdminEvent),
      updatedCount: eligibleSlugs.length,
      skippedEvents,
      message
    });
  } catch (err) {
    next(err);
  }
});
router.patch("/:slug", requireEventAccess, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase().trim();
    const event = await Event.findOne({ slug });
    if (!event) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid event update payload." });
      return;
    }
    const data = parsed.data;
    const isSuperAdmin = req.user.role === "super_admin";
    if (!isSuperAdmin && data.registrationOpen === true) {
      res.status(403).json({ error: REOPEN_FORBIDDEN_MESSAGE });
      return;
    }
    if (!isSuperAdmin) {
      if (data.accent !== void 0 || data.icon !== void 0 || data.visualLabel !== void 0 || data.order !== void 0 || data.coordinators !== void 0) {
        res.status(403).json({ error: "Forbidden: Only Super Admin can modify structural event settings or coordinator assignments." });
        return;
      }
    }
    const nextFormUrl = data.googleFormUrl !== void 0 ? data.googleFormUrl : event.googleFormUrl;
    const nextRegOpen = data.registrationOpen !== void 0 ? data.registrationOpen : event.registrationOpen;
    if (nextRegOpen && !nextFormUrl.trim()) {
      res.status(400).json({ error: "Please provide a valid Google Forms registration link before enabling registration." });
      return;
    }
    if (data.title !== void 0) event.title = data.title;
    if (data.intro !== void 0) event.intro = data.intro;
    if (data.googleFormUrl !== void 0) event.googleFormUrl = data.googleFormUrl;
    if (data.closingDate !== void 0) event.closingDate = data.closingDate;
    if (data.paymentInstructions !== void 0) event.paymentInstructions = data.paymentInstructions;
    if (data.registrationOpen !== void 0) event.registrationOpen = data.registrationOpen;
    if (isSuperAdmin) {
      if (data.accent !== void 0) event.accent = data.accent;
      if (data.icon !== void 0) event.icon = data.icon;
      if (data.visualLabel !== void 0) event.visualLabel = data.visualLabel;
      if (data.order !== void 0) event.order = data.order;
      if (data.coordinators !== void 0) event.coordinators = data.coordinators;
    }
    if (data.content) {
      if (data.content.about) {
        if (data.content.about.overview !== void 0) event.content.about.overview = data.content.about.overview;
        if (data.content.about.description !== void 0) event.content.about.description = data.content.about.description;
        if (data.content.about.importantInfo !== void 0) event.content.about.importantInfo = data.content.about.importantInfo;
      }
      if (data.content.rules) {
        if (data.content.rules.guidelines !== void 0) event.content.rules.guidelines = data.content.rules.guidelines;
        if (data.content.rules.rulesList !== void 0) event.content.rules.rulesList = data.content.rules.rulesList;
        if (data.content.rules.participationInstructions !== void 0) {
          event.content.rules.participationInstructions = data.content.rules.participationInstructions;
        }
      }
      if (data.content.eligibility) {
        if (data.content.eligibility.criteria !== void 0) event.content.eligibility.criteria = data.content.eligibility.criteria;
        if (data.content.eligibility.participationType !== void 0) {
          event.content.eligibility.participationType = data.content.eligibility.participationType;
        }
        if (data.content.eligibility.maxTeamSize !== void 0) {
          event.content.eligibility.maxTeamSize = data.content.eligibility.maxTeamSize;
        }
        if (data.content.eligibility.otherRequirements !== void 0) {
          event.content.eligibility.otherRequirements = data.content.eligibility.otherRequirements;
        }
      }
      if (data.content.rounds) {
        if (data.content.rounds.numberOfRounds !== void 0) event.content.rounds.numberOfRounds = data.content.rounds.numberOfRounds;
        if (data.content.rounds.roundDescriptions !== void 0) {
          event.content.rounds.roundDescriptions = data.content.rounds.roundDescriptions;
        }
        if (data.content.rounds.judgingCriteria !== void 0) event.content.rounds.judgingCriteria = data.content.rounds.judgingCriteria;
        if (data.content.rounds.evaluationProcedures !== void 0) {
          event.content.rounds.evaluationProcedures = data.content.rounds.evaluationProcedures;
        }
        if (data.content.rounds.scoringDetails !== void 0) event.content.rounds.scoringDetails = data.content.rounds.scoringDetails;
      }
    }
    event.updatedBy = new Types.ObjectId(req.user.id);
    await event.save();
    res.json({ event: serializeAdminEvent(event) });
  } catch (err) {
    next(err);
  }
});
router.patch("/:slug/registration", requireEventAccess, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase().trim();
    const event = await Event.findOne({ slug });
    if (!event) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    const parsed = updateRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration settings." });
      return;
    }
    const data = parsed.data;
    if (req.user.role !== "super_admin" && data.registrationOpen === true) {
      res.status(403).json({ error: REOPEN_FORBIDDEN_MESSAGE });
      return;
    }
    const nextFormUrl = data.googleFormUrl !== void 0 ? data.googleFormUrl : event.googleFormUrl;
    const nextRegOpen = data.registrationOpen !== void 0 ? data.registrationOpen : event.registrationOpen;
    if (nextRegOpen && !nextFormUrl.trim()) {
      res.status(400).json({ error: "Please provide a valid Google Forms registration link before enabling registration." });
      return;
    }
    if (data.googleFormUrl !== void 0) event.googleFormUrl = data.googleFormUrl;
    if (data.registrationOpen !== void 0) event.registrationOpen = data.registrationOpen;
    if (data.closingDate !== void 0) event.closingDate = data.closingDate;
    if (data.paymentInstructions !== void 0) event.paymentInstructions = data.paymentInstructions;
    event.updatedBy = new Types.ObjectId(req.user.id);
    await event.save();
    res.json({ event: serializeAdminEvent(event) });
  } catch (err) {
    next(err);
  }
});
router.delete("/:slug", requireSuperAdmin, verifyCsrf, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase().trim();
    const deleted = await Event.findOneAndDelete({ slug });
    if (!deleted) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    await User.updateMany(
      { assignedEventSlug: slug },
      { $set: { assignedEventSlug: null } }
    );
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
var adminEvents_default = router;

// server/routes/adminSettings.ts
import express3 from "express";
import { Types as Types2 } from "mongoose";

// server/middleware/upload.ts
import multer from "multer";
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1
  }
});
function detectValidImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 137 && buffer[1] === 80 && buffer[2] === 78 && buffer[3] === 71 && buffer[4] === 13 && buffer[5] === 10 && buffer[6] === 26 && buffer[7] === 10) {
    return "image/png";
  }
  if (buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255) {
    return "image/jpeg";
  }
  if (buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP") {
    return "image/webp";
  }
  return null;
}

// server/models/SiteSettings.ts
import mongoose5, { Schema as Schema3 } from "mongoose";
var contactSchema = new Schema3(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    phoneDisplay: { type: String, required: true, trim: true, maxlength: 40 },
    phoneHref: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, default: "", trim: true, maxlength: 160 },
    accent: { type: String, enum: ["teal", "terracotta", "purple"], default: "teal" }
  },
  { _id: true }
);
var siteSettingsSchema = new Schema3(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    symposiumSchedule: {
      date: { type: String, default: "2027-01-11", trim: true },
      time: { type: String, default: "00:00", trim: true },
      targetIso: { type: String, default: "2027-01-11T00:00:00+05:30", trim: true }
    },
    contacts: { type: [contactSchema], default: [] },
    departmentContact: {
      email: { type: String, default: "", trim: true, maxlength: 160 },
      phone: { type: String, default: "", trim: true, maxlength: 40 },
      address: { type: String, default: "Department of Computer Technology \u2013 PG, Kongu Engineering College", trim: true, maxlength: 300 },
      note: { type: String, default: "Reach out to the symposium organizers for official queries and coordination.", trim: true, maxlength: 300 }
    },
    socialLinks: {
      instagram: { type: String, default: "", trim: true, maxlength: 400 },
      linkedin: { type: String, default: "", trim: true, maxlength: 400 }
    },
    mascot: {
      data: { type: Buffer, default: null, select: false },
      contentType: { type: String, default: null },
      filename: { type: String, default: null },
      updatedAt: { type: Date, default: null },
      version: { type: Number, default: 1 }
    },
    updatedBy: { type: Schema3.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);
var SiteSettings = mongoose5.model("SiteSettings", siteSettingsSchema);

// server/routes/public.ts
import express2 from "express";
var router2 = express2.Router();
function serializePublicEvent(ev) {
  const open = Boolean(ev.registrationOpen && ev.googleFormUrl && ev.googleFormUrl.trim());
  return {
    slug: ev.slug,
    title: ev.title,
    accent: ev.accent,
    icon: ev.icon,
    visualLabel: ev.visualLabel,
    order: ev.order,
    intro: ev.intro,
    coordinators: ev.coordinators,
    registrationOpen: open,
    googleFormUrl: open ? ev.googleFormUrl : "",
    closingDate: ev.closingDate,
    paymentInstructions: ev.paymentInstructions,
    content: ev.content
  };
}
function serializePublicSettings(settings) {
  const version = settings?.mascot?.version ?? 1;
  const hasCustomMascot = Boolean(settings?.mascot?.contentType);
  const schedule = settings?.symposiumSchedule?.date ? {
    date: settings.symposiumSchedule.date,
    time: settings.symposiumSchedule.time || "00:00",
    targetIso: settings.symposiumSchedule.targetIso || `${settings.symposiumSchedule.date}T${settings.symposiumSchedule.time || "00:00"}:00+05:30`
  } : {
    date: "2027-01-11",
    time: "00:00",
    targetIso: "2027-01-11T00:00:00+05:30"
  };
  return {
    symposiumSchedule: schedule,
    contacts: settings?.contacts ?? [],
    departmentContact: settings?.departmentContact ?? {
      email: "",
      phone: "",
      address: "Department of Computer Technology \u2013 PG, Kongu Engineering College",
      note: "Reach out to the symposium organizers for official queries and coordination."
    },
    socialLinks: settings?.socialLinks ?? {
      instagram: "",
      linkedin: ""
    },
    mascotUrl: hasCustomMascot ? `/api/public/mascot-image?v=${version}` : null,
    hasCustomMascot
  };
}
router2.get("/bootstrap", async (_req, res, next) => {
  try {
    const [events, settings] = await Promise.all([
      Event.find().sort({ order: 1, createdAt: 1 }),
      SiteSettings.findOne({ key: "global" })
    ]);
    res.json({
      events: events.map(serializePublicEvent),
      settings: serializePublicSettings(settings)
    });
  } catch (err) {
    next(err);
  }
});
router2.get("/events", async (_req, res, next) => {
  try {
    const events = await Event.find().sort({ order: 1, createdAt: 1 });
    res.json({ events: events.map(serializePublicEvent) });
  } catch (err) {
    next(err);
  }
});
router2.get("/events/:slug", async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").toLowerCase().trim();
    const event = await Event.findOne({ slug });
    if (!event) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    res.json({ event: serializePublicEvent(event) });
  } catch (err) {
    next(err);
  }
});
router2.get("/mascot-image", async (_req, res, next) => {
  try {
    const settings = await SiteSettings.findOne({ key: "global" }).select("+mascot.data");
    if (!settings?.mascot?.data || !settings.mascot.contentType) {
      res.status(404).json({ error: "No mascot image has been uploaded yet." });
      return;
    }
    res.setHeader("Content-Type", settings.mascot.contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(settings.mascot.data);
  } catch (err) {
    next(err);
  }
});
var public_default = router2;

// server/routes/adminSettings.ts
var router3 = express3.Router();
router3.use(requireAuth, requireSuperAdmin);
async function getOrCreateSettings() {
  let settings = await SiteSettings.findOne({ key: "global" });
  if (!settings) {
    settings = await SiteSettings.create({ key: "global" });
  }
  return settings;
}
router3.get("/", async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot?.filename ?? null,
        mascotUpdatedAt: settings.mascot?.updatedAt ?? null
      }
    });
  } catch (err) {
    next(err);
  }
});
router3.patch("/", verifyCsrf, async (req, res, next) => {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid site settings." });
      return;
    }
    const settings = await getOrCreateSettings();
    const data = parsed.data;
    if (data.symposiumSchedule !== void 0) {
      const { date, time } = data.symposiumSchedule;
      settings.symposiumSchedule = {
        date,
        time,
        targetIso: `${date}T${time}:00+05:30`
      };
    }
    if (data.contacts !== void 0) {
      settings.contacts = data.contacts;
    }
    if (data.departmentContact !== void 0) {
      if (data.departmentContact.email !== void 0) settings.departmentContact.email = data.departmentContact.email;
      if (data.departmentContact.phone !== void 0) settings.departmentContact.phone = data.departmentContact.phone;
      if (data.departmentContact.address !== void 0) settings.departmentContact.address = data.departmentContact.address;
      if (data.departmentContact.note !== void 0) settings.departmentContact.note = data.departmentContact.note;
    }
    if (data.socialLinks !== void 0) {
      if (data.socialLinks.instagram !== void 0) settings.socialLinks.instagram = data.socialLinks.instagram;
      if (data.socialLinks.linkedin !== void 0) settings.socialLinks.linkedin = data.socialLinks.linkedin;
    }
    settings.updatedBy = new Types2.ObjectId(req.user.id);
    await settings.save();
    res.json({
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot?.filename ?? null,
        mascotUpdatedAt: settings.mascot?.updatedAt ?? null
      }
    });
  } catch (err) {
    next(err);
  }
});
router3.post("/mascot", verifyCsrf, imageUpload.single("mascot"), async (req, res, next) => {
  try {
    if (!req.file?.buffer) {
      res.status(400).json({ error: "Please select an image file to upload." });
      return;
    }
    const detectedMime = detectValidImageMime(req.file.buffer);
    if (!detectedMime) {
      res.status(400).json({ error: "Invalid image format. Only PNG, JPEG, and WEBP files are allowed." });
      return;
    }
    const settings = await getOrCreateSettings();
    settings.mascot = {
      data: req.file.buffer,
      contentType: detectedMime,
      filename: req.file.originalname.slice(0, 120),
      updatedAt: /* @__PURE__ */ new Date(),
      version: (settings.mascot?.version ?? 1) + 1
    };
    settings.updatedBy = new Types2.ObjectId(req.user.id);
    await settings.save();
    res.json({
      message: "Mascot image updated successfully.",
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: settings.mascot.filename,
        mascotUpdatedAt: settings.mascot.updatedAt
      }
    });
  } catch (err) {
    next(err);
  }
});
router3.delete("/mascot", verifyCsrf, async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    settings.mascot = {
      data: null,
      contentType: null,
      filename: null,
      updatedAt: null,
      version: (settings.mascot?.version ?? 1) + 1
    };
    settings.updatedBy = new Types2.ObjectId(req.user.id);
    await settings.save();
    res.json({
      message: "Mascot image removed.",
      settings: {
        ...serializePublicSettings(settings),
        mascotFilename: null,
        mascotUpdatedAt: null
      }
    });
  } catch (err) {
    next(err);
  }
});
var adminSettings_default = router3;

// server/routes/adminUsers.ts
import bcrypt from "bcryptjs";
import express4 from "express";
import { isValidObjectId, Types as Types3 } from "mongoose";
var router4 = express4.Router();
function serializeUser(u) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    assignedEventSlug: u.assignedEventSlug,
    isActive: u.isActive,
    mustChangePassword: u.mustChangePassword,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt
  };
}
router4.use(requireAuth, requireSuperAdmin);
router4.get("/", async (_req, res, next) => {
  try {
    const users = await User.find().sort({ role: 1, createdAt: 1 });
    res.json({ users: users.map(serializeUser) });
  } catch (err) {
    next(err);
  }
});
router4.post("/", verifyCsrf, async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid user data." });
      return;
    }
    const data = parsed.data;
    const exists = await User.exists({ email: data.email });
    if (exists) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    let assignedEventSlug = null;
    if (data.role === "coordinator") {
      if (!data.assignedEventSlug) {
        res.status(400).json({ error: "Please assign an event to the coordinator." });
        return;
      }
      const evExists = await Event.exists({ slug: data.assignedEventSlug });
      if (!evExists) {
        res.status(400).json({ error: "Assigned event does not exist." });
        return;
      }
      assignedEventSlug = data.assignedEventSlug;
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash,
      role: data.role,
      assignedEventSlug,
      isActive: data.isActive,
      mustChangePassword: data.role === "coordinator",
      tokenVersion: 0,
      createdBy: new Types3.ObjectId(req.user.id)
    });
    res.status(201).json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});
router4.patch("/:id", verifyCsrf, async (req, res, next) => {
  try {
    const id = String(req.params.id || "");
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: "Invalid user ID." });
      return;
    }
    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid user update payload." });
      return;
    }
    const user = await User.findById(id);
    if (!user) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    const data = parsed.data;
    const isSelf = String(user._id) === req.user.id;
    if (isSelf && data.isActive === false) {
      res.status(400).json({ error: "You cannot deactivate your own active Super Admin account." });
      return;
    }
    if (isSelf && data.role && data.role !== "super_admin") {
      res.status(400).json({ error: "You cannot demote your own Super Admin role." });
      return;
    }
    const nextRole = data.role ?? user.role;
    let nextSlug = data.assignedEventSlug !== void 0 ? data.assignedEventSlug : user.assignedEventSlug;
    if (nextRole === "coordinator") {
      if (!nextSlug) {
        res.status(400).json({ error: "Coordinators must be assigned to an event." });
        return;
      }
      const evExists = await Event.exists({ slug: nextSlug });
      if (!evExists) {
        res.status(400).json({ error: "Assigned event does not exist." });
        return;
      }
    } else {
      nextSlug = null;
    }
    if (data.name !== void 0) user.name = data.name;
    user.role = nextRole;
    user.assignedEventSlug = nextSlug;
    if (data.isActive !== void 0) {
      if (user.isActive && !data.isActive) {
        user.tokenVersion += 1;
      }
      user.isActive = data.isActive;
    }
    if (data.password) {
      user.passwordHash = await bcrypt.hash(data.password, 12);
      user.mustChangePassword = user.role === "coordinator";
      user.tokenVersion += 1;
    }
    await user.save();
    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
});
router4.delete("/:id", verifyCsrf, async (req, res, next) => {
  try {
    const id = String(req.params.id || "");
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: "Invalid user ID." });
      return;
    }
    if (id === req.user.id) {
      res.status(400).json({ error: "You cannot delete your own account." });
      return;
    }
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
var adminUsers_default = router4;

// server/routes/auth.ts
import bcrypt2 from "bcryptjs";
import express5 from "express";
var router5 = express5.Router();
var DUMMY_BCRYPT_HASH = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO9aS3vS8q3s5F1Q8U4G2s5B7W1r0P4Xe";
router5.get("/csrf-token", (req, res) => {
  const csrfToken = issueCsrfToken(req, res);
  res.json({ csrfToken });
});
router5.post("/login", loginRateLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials payload." });
      return;
    }
    const { email, password, portal } = parsed.data;
    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordMatches = user ? await bcrypt2.compare(password, user.passwordHash) : await bcrypt2.compare(password, DUMMY_BCRYPT_HASH);
    if (!user || !passwordMatches) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: "This account has been deactivated. Contact the Super Admin." });
      return;
    }
    if (portal === "admin" && user.role !== "super_admin") {
      res.status(403).json({ error: "Access denied. Event Coordinators cannot log in through the Admin URL." });
      return;
    }
    if (portal === "coordinator" && user.role !== "coordinator") {
      res.status(403).json({ error: "Access denied. Only Event Coordinators can log in through this URL." });
      return;
    }
    user.lastLoginAt = /* @__PURE__ */ new Date();
    await user.save();
    const token = signAuthToken(user);
    setAuthCookie(res, req, token, user.role);
    issueCsrfToken(req, res);
    res.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        assignedEventSlug: user.assignedEventSlug,
        mustChangePassword: user.mustChangePassword
      }
    });
  } catch (err) {
    next(err);
  }
});
router5.post("/logout", verifyCsrf, (req, res) => {
  clearAuthCookie(res, req, getRequestedPortal(req));
  res.json({ ok: true });
});
router5.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});
router5.post("/change-password", requireAuth, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password input." });
      return;
    }
    const { currentPassword, newPassword } = parsed.data;
    if (currentPassword === newPassword) {
      res.status(400).json({ error: "New password must be different from your current password." });
      return;
    }
    const user = await User.findById(req.user.id).select("+passwordHash");
    if (!user) {
      res.status(404).json({ error: "User account not found." });
      return;
    }
    const valid = await bcrypt2.compare(currentPassword, user.passwordHash);
    if (!valid) {
      res.status(400).json({ error: "Current password is incorrect." });
      return;
    }
    user.passwordHash = await bcrypt2.hash(newPassword, 12);
    user.mustChangePassword = false;
    user.tokenVersion += 1;
    await user.save();
    const token = signAuthToken(user);
    setAuthCookie(res, req, token, user.role);
    res.json({
      message: "Password updated successfully.",
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        assignedEventSlug: user.assignedEventSlug,
        mustChangePassword: user.mustChangePassword
      }
    });
  } catch (err) {
    next(err);
  }
});
var auth_default = router5;

// server/seed/seedData.ts
import bcrypt3 from "bcryptjs";
var DEFAULT_EVENTS = [
  {
    slug: "paper-presentation",
    title: "Paper Presentation",
    accent: "coral",
    icon: "01",
    visualLabel: "IDEAS / RESEARCH",
    order: 1,
    intro: "Official event information for Paper Presentation will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Dr. P. Ananthi", "Ms. S. Varshini", "Ms. B. Sathapriya", "Dr. S. Devi"],
      students: ["Subaharini C. S. \u2014 III M.Sc", "Vidhyakar S. \u2014 III M.Sc", "Varuni K. \u2014 II M.Sc", "Vedaviyas M. \u2014 I M.Sc"]
    }
  },
  {
    slug: "project-presentation",
    title: "Project Presentation",
    accent: "teal",
    icon: "02",
    visualLabel: "IDEAS / PROJECTS",
    order: 2,
    intro: "Official event information for Project Presentation will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Ms. K. Karthika", "Mr. N. Vidhya", "Mr. C. Rukmanikhandhan", "Mr. K. RishiKumar"],
      students: ["Nivetha S. \u2014 III M.Sc", "Kavindra N. \u2014 III M.Sc", "Rithanaya P. \u2014 II M.Sc", "Naveen V. \u2014 I M.Sc"]
    }
  },
  {
    slug: "ui-ux",
    title: "UI/UX",
    accent: "purple",
    icon: "03",
    visualLabel: "DESIGN / EXPERIENCE",
    order: 3,
    intro: "Official event information for UI/UX will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Mr. A. Vijay"],
      students: ["Rohit B. \u2014 III M.Sc", "Shree Dharshan S. \u2014 III M.Sc", "Janasruthi G. \u2014 II M.Sc", "Santhosh T. \u2014 I M.Sc"]
    }
  },
  {
    slug: "tech-riddle",
    title: "Tech Riddle",
    accent: "amber",
    icon: "04",
    visualLabel: "LOGIC / THINKING",
    order: 4,
    intro: "Official event information for Tech Riddle will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Mr. A. Sridhar"],
      students: ["Dineesh M. \u2014 III M.Sc", "Sujithaa A. \u2014 III M.Sc", "Illango G. \u2014 II M.Sc", "Kanishka C. \u2014 I M.Sc"]
    }
  },
  {
    slug: "treasure-hunt",
    title: "Treasure Hunt",
    accent: "teal",
    icon: "05",
    visualLabel: "DISCOVERY / EXPLORE",
    order: 5,
    intro: "Official event information for Treasure Hunt will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Ms. Malathi Eswaran"],
      students: ["Gopigaa S. V. \u2014 III M.Sc", "Karsuvathini S. \u2014 III M.Sc", "Kanishkumar M. \u2014 II M.Sc", "Deepan S. \u2014 I M.Sc"]
    }
  },
  {
    slug: "bgm-puzzle",
    title: "BGM Puzzle",
    accent: "coral",
    icon: "06",
    visualLabel: "SOUND / LISTEN",
    order: 6,
    intro: "Official event information for BGM Puzzle will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Dr. C. JamunaDevi"],
      students: ["Dineshwaran S. \u2014 III M.Sc", "Dharanidharan M. \u2014 III M.Sc", "Subhanithi M. \u2014 III M.Sc", "Keerthana G. \u2014 II M.Sc", "Priyaswara \u2014 I M.Sc"]
    }
  },
  {
    slug: "fables-to-facts",
    title: "Fables to Facts",
    accent: "purple",
    icon: "07",
    visualLabel: "STORIES / KNOWLEDGE",
    order: 7,
    intro: "Official event information for Fables to Facts will be published here once confirmed by the organisers.",
    coordinators: {
      staff: ["Dr. S. Deepa"],
      students: ["Goutham T. S. \u2014 III M.Sc", "Gopika P. \u2014 III M.Sc", "Sahana M. \u2014 II M.Sc", "Rakshana S. \u2014 I M.Sc"]
    }
  }
];
var DEFAULT_CONTACTS = [
  {
    name: "Dr. M. Arumugam",
    role: "Association Incharge",
    phoneDisplay: "+91 98427 78152",
    phoneHref: "tel:+919842778152",
    email: "",
    accent: "teal"
  },
  {
    name: "Dharanesh K",
    role: "Secretary",
    phoneDisplay: "+91 93429 92454",
    phoneHref: "tel:+919342992454",
    email: "",
    accent: "terracotta"
  },
  {
    name: "Akshaya P J",
    role: "Additional Secretary",
    phoneDisplay: "+91 99420 88296",
    phoneHref: "tel:+919942088296",
    email: "",
    accent: "purple"
  }
];
async function ensureSeedData() {
  const superAdminExists = await User.exists({ role: "super_admin" });
  if (!superAdminExists) {
    const passwordHash = await bcrypt3.hash(env.seedSuperAdminPassword, 12);
    await User.create({
      name: "Dharanesh (Super Admin)",
      email: env.seedSuperAdminEmail,
      passwordHash,
      role: "super_admin",
      assignedEventSlug: null,
      isActive: true,
      mustChangePassword: true,
      tokenVersion: 0
    });
  }
  const eventCount = await Event.countDocuments();
  if (eventCount === 0) {
    await Event.insertMany(
      DEFAULT_EVENTS.map((ev) => ({
        ...ev,
        registrationOpen: false,
        googleFormUrl: "",
        closingDate: null,
        paymentInstructions: null,
        content: {
          about: { overview: "", description: "", importantInfo: "" },
          rules: { guidelines: "", rulesList: [], participationInstructions: "" },
          eligibility: { criteria: "", participationType: "", maxTeamSize: null, otherRequirements: "" },
          rounds: {
            numberOfRounds: null,
            roundDescriptions: "",
            judgingCriteria: "",
            evaluationProcedures: "",
            scoringDetails: ""
          }
        }
      }))
    );
  }
  const settingsExists = await SiteSettings.exists({ key: "global" });
  if (!settingsExists) {
    await SiteSettings.create({
      key: "global",
      symposiumSchedule: {
        date: "2027-01-11",
        time: "00:00",
        targetIso: "2027-01-11T00:00:00+05:30"
      },
      contacts: DEFAULT_CONTACTS,
      departmentContact: {
        email: "",
        phone: "",
        address: "Department of Computer Technology \u2013 PG, Kongu Engineering College",
        note: "Reach out to the symposium organizers for official queries and coordination."
      },
      socialLinks: {
        instagram: "",
        linkedin: ""
      },
      mascot: {
        data: null,
        contentType: null,
        filename: null,
        updatedAt: null,
        version: 1
      }
    });
  }
}

// server/app.ts
var dbReadyPromise = null;
async function ensureDbReady() {
  if (!dbReadyPromise) {
    dbReadyPromise = (async () => {
      await connectDatabase();
      await ensureSeedData();
    })().catch((err) => {
      dbReadyPromise = null;
      throw err;
    });
  }
  return dbReadyPromise;
}
function createApp() {
  const app2 = express6();
  app2.set("trust proxy", 1);
  app2.disable("x-powered-by");
  app2.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: ["'self'", ...env.clientOrigins],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"]
        }
      },
      crossOriginEmbedderPolicy: false
    })
  );
  app2.use((req, res, next) => {
    const host = req.get("x-forwarded-host") || req.get("host");
    const dynamicOrigins = host ? [...env.clientOrigins, `${req.protocol}://${host}`, `https://${host}`] : env.clientOrigins;
    return cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (dynamicOrigins.includes(origin)) return callback(null, true);
        return callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
      allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Portal-Mode"]
    })(req, res, next);
  });
  app2.use(express6.json({ limit: "1mb" }));
  app2.use(express6.urlencoded({ extended: false, limit: "1mb" }));
  app2.use(cookieParser());
  app2.use("/api", (req, res, next) => {
    if (req.path !== "/public/mascot-image") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    }
    next();
  });
  app2.use("/api", apiRateLimiter);
  app2.get("/api/health", async (_req, res) => {
    if (env.configErrors.length > 0) {
      res.status(500).json({ ok: false, configErrors: env.configErrors });
      return;
    }
    try {
      await ensureDbReady();
      res.json({ ok: true, db: "connected" });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : "Database connection failed"
      });
    }
  });
  app2.use("/api", async (req, res, next) => {
    if (env.nodeEnv === "test" || req.path === "/auth/csrf-token" || req.path === "/health") {
      next();
      return;
    }
    if (env.configErrors.length > 0) {
      res.status(500).json({ error: env.configErrors[0] });
      return;
    }
    try {
      await ensureDbReady();
      next();
    } catch (err) {
      console.error("[DB Ready Error]", err);
      res.status(500).json({
        error: "Database connection failed. Verify MONGODB_URI and MongoDB Atlas IP Network Access (0.0.0.0/0)."
      });
    }
  });
  app2.use("/api/public", public_default);
  app2.use("/api/auth", auth_default);
  app2.use("/api/admin/events", adminEvents_default);
  app2.use("/api/admin/users", adminUsers_default);
  app2.use("/api/admin/settings", adminSettings_default);
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  if (env.isProd && !env.isVercel) {
    const distDir = path.resolve(process.cwd(), "dist");
    const indexHtml = path.join(distDir, "index.html");
    if (fs.existsSync(indexHtml)) {
      app2.use(express6.static(distDir));
      app2.use((_req, res) => {
        res.sendFile(indexHtml);
      });
    }
  }
  app2.use((err, _req, res, _next) => {
    if (err instanceof multer2.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(400).json({ error: "Image file is too large. Maximum allowed size is 5 MB." });
        return;
      }
      res.status(400).json({ error: "Invalid file upload request." });
      return;
    }
    if (err instanceof Error && err.message === "Origin not allowed by CORS") {
      res.status(403).json({ error: "Forbidden origin." });
      return;
    }
    console.error("[API Error]", err);
    res.status(500).json({ error: "An internal server error occurred." });
  });
  return app2;
}

// server/vercelEntry.ts
var app = createApp();
function handler(req, res) {
  return app(req, res);
}
export {
  handler as default
};
