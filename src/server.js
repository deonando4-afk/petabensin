import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import jwt from "jsonwebtoken";
import pool from "./db.js";
import { haversineKm, parseCoordinate } from "./geo.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const fuelTypes = new Set(["Pertalite", "Pertamax", "Solar"]);
const reportTypes = new Set(["Stok Habis", "Harga Beda", "Tutup", "Lokasi Salah"]);
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 characters.");
}

app.use(helmet());
app.use(cors({ origin: clientOrigin }));
app.use(express.json({ limit: "32kb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.use("/api", rateLimit({ windowMs: 60 * 1000, limit: 180 }));

function sendError(response, status, message) {
  response.status(status).json({ error: message });
}

function asyncRoute(handler) {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

function requireAuth(request, response, next) {
  const authorization = request.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) {
    return sendError(response, 401, "Silakan masuk untuk melakukan tindakan ini.");
  }
  try {
    request.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch {
    return sendError(response, 401, "Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.");
  }
}

function requireMerchant(request, response, next) {
  if (request.user?.role !== "merchant") {
    return sendError(response, 403, "Tindakan ini hanya tersedia untuk akun merchant.");
  }
  return next();
}

function requireAdmin(request, response, next) {
  if (!request.user?.isAdmin) {
    return sendError(response, 403, "Tindakan ini hanya tersedia untuk admin.");
  }
  return next();
}

function validText(value, maxLength) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

function validTime(value) {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function listingFilters(request) {
  const conditions = [];
  const values = [];
  const search = typeof request.query.q === "string" ? request.query.q.trim().slice(0, 100) : "";

  if (search) {
    conditions.push("(m.name LIKE ? OR m.address LIKE ? OR m.kecamatan LIKE ?)");
    values.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const fuelType = request.query.fuelType;
  if (fuelType && !fuelTypes.has(fuelType)) {
    return { error: "Jenis BBM tidak dikenal." };
  }

  const minimumPrice = request.query.minPrice === undefined ? null : Number(request.query.minPrice);
  const maximumPrice = request.query.maxPrice === undefined ? null : Number(request.query.maxPrice);
  if (
    (minimumPrice !== null && (!Number.isFinite(minimumPrice) || minimumPrice < 0)) ||
    (maximumPrice !== null && (!Number.isFinite(maximumPrice) || maximumPrice < 0)) ||
    (minimumPrice !== null && maximumPrice !== null && minimumPrice > maximumPrice)
  ) {
    return { error: "Rentang harga tidak valid." };
  }

  const stockOnly = request.query.inStock === "true";
  const verifiedOnly = request.query.verified === "true";
  if (verifiedOnly) conditions.push("m.verified_status = 'verified'");

  const listingConditions = [];
  const listingValues = [];
  if (fuelType) {
    listingConditions.push("f.fuel_type = ?");
    listingValues.push(fuelType);
  }
  if (stockOnly) listingConditions.push("f.in_stock = 1");
  if (minimumPrice !== null) {
    listingConditions.push("f.price >= ?");
    listingValues.push(minimumPrice);
  }
  if (maximumPrice !== null) {
    listingConditions.push("f.price <= ?");
    listingValues.push(maximumPrice);
  }
  if (listingConditions.length) {
    conditions.push(
      `EXISTS (SELECT 1 FROM fuel_listings f WHERE f.merchant_id = m.id AND ${listingConditions.join(" AND ")})`,
    );
    values.push(...listingValues);
  }
  return { where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "", values };
}

async function fetchFuelListings(merchantIds) {
  if (!merchantIds.length) return new Map();
  const placeholders = merchantIds.map(() => "?").join(",");
  const [rows] = await pool.execute(
    `SELECT id, merchant_id, fuel_type, price, in_stock, updated_at
     FROM fuel_listings WHERE merchant_id IN (${placeholders}) ORDER BY fuel_type`,
    merchantIds,
  );
  const listings = new Map(merchantIds.map((id) => [id, []]));
  for (const row of rows) {
    listings.get(row.merchant_id)?.push({
      id: row.id,
      fuelType: row.fuel_type,
      price: row.price,
      inStock: Boolean(row.in_stock),
      updatedAt: row.updated_at,
    });
  }
  return listings;
}

function presentMerchant(row, fuelListings, distanceKm = null) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    district: row.kecamatan,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    openTime: row.open_time,
    closeTime: row.close_time,
    verifiedStatus: row.verified_status,
    isClaimed: Boolean(row.is_claimed),
    averageRating: Number(row.average_rating || 0),
    reviewCount: Number(row.review_count || 0),
    fuelListings,
    distanceKm,
  };
}

app.get(
  "/api/health",
  asyncRoute(async (_request, response) => {
    await pool.query("SELECT 1");
    response.json({ status: "ok", database: "connected" });
  }),
);

app.get(
  "/api/merchants",
  asyncRoute(async (request, response) => {
    const filters = listingFilters(request);
    if (filters.error) return sendError(response, 400, filters.error);

    const latitude = parseCoordinate(request.query.lat, -90, 90);
    const longitude = parseCoordinate(request.query.lng, -180, 180);
    if ((request.query.lat !== undefined && latitude === null) || (request.query.lng !== undefined && longitude === null)) {
      return sendError(response, 400, "Koordinat lokasi tidak valid.");
    }
    if ((latitude === null) !== (longitude === null)) {
      return sendError(response, 400, "Kirim latitude dan longitude secara bersamaan.");
    }
    if (request.query.sort !== undefined && !new Set(["area", "nearest", "distance", "rating", "price"]).has(request.query.sort)) {
      return sendError(response, 400, "Urutan lokasi tidak dikenal.");
    }

    const [rows] = await pool.execute(
      `SELECT m.id, m.name, m.address, m.kecamatan, m.latitude, m.longitude,
              m.open_time, m.close_time, m.verified_status, m.is_claimed,
              COALESCE(AVG(r.rating), 0) AS average_rating, COUNT(r.id) AS review_count
       FROM merchants m
       LEFT JOIN reviews r ON r.merchant_id = m.id
       ${filters.where}
       GROUP BY m.id
       LIMIT 500`,
      filters.values,
    );

    const fuelMap = await fetchFuelListings(rows.map((row) => row.id));
    const merchants = rows.map((row) => {
      const distance = latitude === null || longitude === null
        ? null
        : haversineKm(latitude, longitude, Number(row.latitude), Number(row.longitude));
      return presentMerchant(row, fuelMap.get(row.id) || [], distance);
    });

    const sort = request.query.sort;
    if ((sort === "nearest" || sort === "distance") && latitude === null) {
      return sendError(response, 400, "Lokasi diperlukan untuk mengurutkan berdasarkan jarak.");
    }
    if (sort === "nearest" || sort === "distance") {
      merchants.sort((a, b) => a.distanceKm - b.distanceKm);
    } else if (sort === "rating") {
      merchants.sort((a, b) => b.averageRating - a.averageRating || a.name.localeCompare(b.name));
    } else if (sort === "price") {
      const price = (merchant) => Math.min(...merchant.fuelListings.map((fuel) => fuel.price), Infinity);
      merchants.sort((a, b) => price(a) - price(b) || a.name.localeCompare(b.name));
    }

    response.json({ items: merchants });
  }),
);

app.get(
  "/api/merchants/:id",
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.id);
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");

    const [rows] = await pool.execute(
      `SELECT m.id, m.name, m.address, m.kecamatan, m.latitude, m.longitude,
              m.open_time, m.close_time, m.verified_status, m.is_claimed,
              COALESCE(AVG(r.rating), 0) AS average_rating, COUNT(r.id) AS review_count
       FROM merchants m LEFT JOIN reviews r ON r.merchant_id = m.id
       WHERE m.id = ? GROUP BY m.id`,
      [merchantId],
    );
    if (!rows.length) return sendError(response, 404, "Lokasi tidak ditemukan.");
    const fuelMap = await fetchFuelListings([merchantId]);
    const [reviews] = await pool.execute(
      `SELECT r.id, r.rating, r.comment, r.created_at, u.name AS reviewer_name
       FROM reviews r JOIN users u ON u.id = r.user_id
       WHERE r.merchant_id = ? ORDER BY r.created_at DESC LIMIT 50`,
      [merchantId],
    );
    response.json({
      item: presentMerchant(rows[0], fuelMap.get(merchantId) || []),
      reviews: reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.created_at,
        reviewerName: review.reviewer_name,
      })),
    });
  }),
);

app.post(
  "/api/auth/register",
  asyncRoute(async (request, response) => {
    const { name, email, password, phone, role } = request.body || {};
    if (!validText(name, 120) || !validText(email, 160) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendError(response, 400, "Nama atau alamat email tidak valid.");
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
      return sendError(response, 400, "Kata sandi harus terdiri dari 8 sampai 128 karakter.");
    }
    if (role !== undefined && role !== "driver" && role !== "merchant") {
      return sendError(response, 400, "Jenis akun tidak valid.");
    }
    if (phone !== undefined && phone !== null && (typeof phone !== "string" || phone.length > 30)) {
      return sendError(response, 400, "Nomor telepon tidak valid.");
    }
    const normalizedEmail = email.trim().toLowerCase();
    const [existing] = await pool.execute("SELECT id FROM users WHERE email = ? LIMIT 1", [normalizedEmail]);
    if (existing.length) return sendError(response, 409, "Email tersebut sudah terdaftar.");

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)",
      [name.trim(), normalizedEmail, passwordHash, role || "driver", phone?.trim() || null],
    );
    const user = { id: result.insertId, name: name.trim(), role: role || "driver", isAdmin: false };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "12h" });
    response.status(201).json({ token, user });
  }),
);

app.post(
  "/api/auth/login",
  asyncRoute(async (request, response) => {
    const { email, password } = request.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return sendError(response, 400, "Email dan kata sandi harus diisi.");
    }
    const [rows] = await pool.execute(
      "SELECT id, name, email, password_hash, role, is_admin FROM users WHERE email = ? LIMIT 1",
      [email.trim().toLowerCase()],
    );
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      return sendError(response, 401, "Email atau kata sandi salah.");
    }
    const user = { id: rows[0].id, name: rows[0].name, role: rows[0].role, isAdmin: Boolean(rows[0].is_admin) };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "12h" });
    response.json({ token, user });
  }),
);

app.get(
  "/api/merchant/managed",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const [rows] = await pool.execute(
      `SELECT id, name, address, kecamatan, latitude, longitude, open_time, close_time, verified_status
       FROM merchants WHERE user_id = ? ORDER BY name`,
      [request.user.id],
    );
    const fuelMap = await fetchFuelListings(rows.map((row) => row.id));
    response.json({
      items: rows.map((row) => ({
        ...row,
        fuelListings: fuelMap.get(row.id) || [],
      })),
    });
  }),
);

app.post(
  "/api/merchants",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const { name, address, district, latitude, longitude, openTime, closeTime } = request.body || {};
    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);
    if (!validText(name, 160) || !validText(address, 255) || !validText(district, 100)) {
      return sendError(response, 400, "Nama toko, alamat, dan kecamatan wajib diisi.");
    }
    if (lat === null || lng === null || !validTime(openTime) || !validTime(closeTime)) {
      return sendError(response, 400, "Koordinat dan jam buka/tutup harus valid.");
    }
    const [result] = await pool.execute(
      `INSERT INTO merchants
       (user_id, name, address, kecamatan, latitude, longitude, location, open_time, close_time, verified_status, is_claimed)
       VALUES (?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326, 'axis-order=long-lat'), ?, ?, 'unverified', 1)`,
      [
        request.user.id,
        name.trim(),
        address.trim(),
        district.trim(),
        lat,
        lng,
        `POINT(${lng} ${lat})`,
        openTime,
        closeTime,
      ],
    );
    response.status(201).json({ id: result.insertId, message: "Lokasi toko berhasil ditambahkan dan menunggu verifikasi." });
  }),
);

app.put(
  "/api/merchant/merchants/:merchantId",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.merchantId);
    const { name, address, district, latitude, longitude, openTime, closeTime } = request.body || {};
    const lat = parseCoordinate(latitude, -90, 90);
    const lng = parseCoordinate(longitude, -180, 180);
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");
    if (!validText(name, 160) || !validText(address, 255) || !validText(district, 100)) {
      return sendError(response, 400, "Nama toko, alamat, dan kecamatan wajib diisi.");
    }
    if (lat === null || lng === null || !validTime(openTime) || !validTime(closeTime)) {
      return sendError(response, 400, "Koordinat dan jam buka/tutup harus valid.");
    }
    await pool.execute(
      `UPDATE merchants
       SET name = ?, address = ?, kecamatan = ?, latitude = ?, longitude = ?,
           location = ST_GeomFromText(?, 4326, 'axis-order=long-lat'),
           open_time = ?, close_time = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [
        name.trim(),
        address.trim(),
        district.trim(),
        lat,
        lng,
        `POINT(${lng} ${lat})`,
        openTime,
        closeTime,
        merchantId,
        request.user.id,
      ],
    );
    const [owned] = await pool.execute(
      "SELECT id FROM merchants WHERE id = ? AND user_id = ? LIMIT 1",
      [merchantId, request.user.id],
    );
    if (!owned.length) return sendError(response, 404, "Lokasi tidak ditemukan pada toko yang Anda kelola.");
    response.json({ message: "Informasi toko berhasil diperbarui." });
  }),
);

app.post(
  "/api/merchants/:id/claim",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.id);
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");
    const [merchants] = await pool.execute(
      "SELECT id, user_id, is_claimed FROM merchants WHERE id = ? LIMIT 1",
      [merchantId],
    );
    if (!merchants.length) return sendError(response, 404, "Lokasi tidak ditemukan.");
    if (merchants[0].user_id === request.user.id) return sendError(response, 409, "Lokasi ini sudah dikelola akun Anda.");
    if (merchants[0].is_claimed) return sendError(response, 409, "Lokasi ini sudah diklaim oleh pemiliknya.");
    const [claims] = await pool.execute(
      "SELECT id FROM merchant_claims WHERE merchant_id = ? AND claimant_user_id = ? AND status = 'pending' LIMIT 1",
      [merchantId, request.user.id],
    );
    if (claims.length) return sendError(response, 409, "Klaim lokasi Anda masih menunggu pemeriksaan.");
    if (request.body?.businessNote !== undefined && request.body.businessNote !== null && (typeof request.body.businessNote !== "string" || request.body.businessNote.length > 255)) {
      return sendError(response, 400, "Catatan usaha maksimal 255 karakter.");
    }
    if (request.body?.phone !== undefined && request.body.phone !== null && (typeof request.body.phone !== "string" || request.body.phone.length > 40)) {
      return sendError(response, 400, "Nomor telepon tidak valid.");
    }
    await pool.execute(
      "INSERT INTO merchant_claims (merchant_id, claimant_user_id, business_note, phone) VALUES (?, ?, ?, ?)",
      [merchantId, request.user.id, request.body?.businessNote?.trim() || null, request.body?.phone?.trim() || null],
    );
    response.status(201).json({ message: "Klaim berhasil dikirim dan menunggu pemeriksaan." });
  }),
);

app.get(
  "/api/admin/claims",
  requireAuth,
  requireAdmin,
  asyncRoute(async (_request, response) => {
    const [rows] = await pool.execute(
      `SELECT c.id, c.merchant_id, c.claimant_user_id, c.business_note, c.phone, c.created_at,
              m.name AS merchant_name, m.address AS merchant_address, m.is_claimed,
              u.name AS claimant_name, u.email AS claimant_email
       FROM merchant_claims c
       JOIN merchants m ON m.id = c.merchant_id
       JOIN users u ON u.id = c.claimant_user_id
       WHERE c.status = 'pending'
       ORDER BY c.created_at ASC`,
    );
    response.json({ items: rows });
  }),
);

app.patch(
  "/api/admin/claims/:id",
  requireAuth,
  requireAdmin,
  asyncRoute(async (request, response) => {
    const claimId = Number(request.params.id);
    const { status } = request.body || {};
    if (!Number.isInteger(claimId) || claimId < 1) return sendError(response, 400, "ID klaim tidak valid.");
    if (status !== "approved" && status !== "rejected") return sendError(response, 400, "Status klaim harus approved atau rejected.");

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [claims] = await connection.execute(
        "SELECT id, merchant_id, claimant_user_id, status FROM merchant_claims WHERE id = ? FOR UPDATE",
        [claimId],
      );
      if (!claims.length) {
        await connection.rollback();
        return sendError(response, 404, "Klaim tidak ditemukan.");
      }
      if (claims[0].status !== "pending") {
        await connection.rollback();
        return sendError(response, 409, "Klaim ini sudah diproses.");
      }
      if (status === "approved") {
        const [merchants] = await connection.execute(
          "SELECT is_claimed FROM merchants WHERE id = ? FOR UPDATE",
          [claims[0].merchant_id],
        );
        if (!merchants.length || merchants[0].is_claimed) {
          await connection.rollback();
          return sendError(response, 409, "Lokasi tidak tersedia untuk diklaim.");
        }
        await connection.execute(
          "UPDATE merchants SET user_id = ?, is_claimed = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          [claims[0].claimant_user_id, claims[0].merchant_id],
        );
      }
      await connection.execute(
        "UPDATE merchant_claims SET status = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?",
        [status, claimId],
      );
      await connection.commit();
      response.json({ message: status === "approved" ? "Klaim disetujui dan lokasi kini dikelola merchant." : "Klaim ditolak." });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }),
);

app.post(
  "/api/merchant/merchants/:merchantId/fuel-listings",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.merchantId);
    const { fuelType, price, inStock } = request.body || {};
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");
    if (!fuelTypes.has(fuelType) || !Number.isInteger(price) || price < 0 || typeof inStock !== "boolean") {
      return sendError(response, 400, "Jenis BBM, harga, atau status stok tidak valid.");
    }
    const [owned] = await pool.execute("SELECT id FROM merchants WHERE id = ? AND user_id = ? LIMIT 1", [merchantId, request.user.id]);
    if (!owned.length) return sendError(response, 403, "Anda tidak memiliki izin mengelola lokasi ini.");
    await pool.execute(
      `INSERT INTO fuel_listings (merchant_id, fuel_type, price, in_stock)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE price = VALUES(price), in_stock = VALUES(in_stock), updated_at = CURRENT_TIMESTAMP`,
      [merchantId, fuelType, price, inStock ? 1 : 0],
    );
    response.status(201).json({ message: "Informasi BBM berhasil diperbarui." });
  }),
);

app.put(
  "/api/merchant/fuel-listings/:listingId",
  requireAuth,
  requireMerchant,
  asyncRoute(async (request, response) => {
    const listingId = Number(request.params.listingId);
    const { price, inStock } = request.body || {};
    if (!Number.isInteger(listingId) || listingId < 1) return sendError(response, 400, "ID BBM tidak valid.");
    if (!Number.isInteger(price) || price < 0 || typeof inStock !== "boolean") {
      return sendError(response, 400, "Harga atau status stok tidak valid.");
    }
    await pool.execute(
      `UPDATE fuel_listings f JOIN merchants m ON m.id = f.merchant_id
       SET f.price = ?, f.in_stock = ?, f.updated_at = CURRENT_TIMESTAMP
       WHERE f.id = ? AND m.user_id = ?`,
      [price, inStock ? 1 : 0, listingId, request.user.id],
    );
    const [owned] = await pool.execute(
      `SELECT f.id FROM fuel_listings f JOIN merchants m ON m.id = f.merchant_id
       WHERE f.id = ? AND m.user_id = ? LIMIT 1`,
      [listingId, request.user.id],
    );
    if (!owned.length) return sendError(response, 404, "Informasi BBM tidak ditemukan pada toko yang Anda kelola.");
    response.json({ message: "Harga dan stok berhasil diperbarui." });
  }),
);

app.post(
  "/api/merchants/:id/reviews",
  requireAuth,
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.id);
    const { rating, comment } = request.body || {};
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return sendError(response, 400, "Rating harus bernilai 1 sampai 5.");
    if (comment !== undefined && comment !== null && (typeof comment !== "string" || comment.length > 2000)) {
      return sendError(response, 400, "Ulasan maksimal 2000 karakter.");
    }
    try {
      const [result] = await pool.execute(
        "INSERT INTO reviews (merchant_id, user_id, rating, comment) VALUES (?, ?, ?, ?)",
        [merchantId, request.user.id, rating, comment?.trim() || null],
      );
      response.status(201).json({ id: result.insertId, message: "Ulasan berhasil dikirim." });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") return sendError(response, 409, "Anda sudah pernah memberi ulasan untuk toko ini.");
      if (error.code === "ER_NO_REFERENCED_ROW_2") return sendError(response, 404, "Lokasi tidak ditemukan.");
      throw error;
    }
  }),
);

app.post(
  "/api/merchants/:id/reports",
  requireAuth,
  asyncRoute(async (request, response) => {
    const merchantId = Number(request.params.id);
    const { reportType, notes } = request.body || {};
    if (!Number.isInteger(merchantId) || merchantId < 1) return sendError(response, 400, "ID lokasi tidak valid.");
    if (!reportTypes.has(reportType)) return sendError(response, 400, "Jenis laporan tidak dikenal.");
    if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > 255)) {
      return sendError(response, 400, "Catatan laporan maksimal 255 karakter.");
    }
    const [result] = await pool.execute(
      "INSERT INTO reports (merchant_id, user_id, report_type, notes) VALUES (?, ?, ?, ?)",
      [merchantId, request.user.id, reportType, notes?.trim() || null],
    );
    response.status(201).json({ id: result.insertId, message: "Laporan berhasil dikirim. Terima kasih membantu pengendara lain." });
  }),
);

app.use((request, response) => sendError(response, 404, `Endpoint ${request.method} ${request.path} tidak ditemukan.`));

app.use((error, _request, response, _next) => {
  console.error(error);
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return sendError(response, 400, "Format JSON tidak valid.");
  }
  if (error.type === "entity.too.large") return sendError(response, 413, "Ukuran permintaan terlalu besar.");
  if (error.code === "ER_DUP_ENTRY") return sendError(response, 409, "Data tersebut sudah terdaftar.");
  if (error.code === "ER_NO_REFERENCED_ROW_2") return sendError(response, 404, "Data terkait tidak ditemukan.");
  return sendError(response, 500, "Terjadi kesalahan pada server. Silakan coba kembali.");
});

app.listen(port, () => {
  console.log(`PertaminiFinder API listening at http://localhost:${port}`);
});
