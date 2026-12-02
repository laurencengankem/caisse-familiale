
const DATA_KEY = "data";
const MODIFIED_KEY = "modifiedTime";

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN;

    if (request.method === "OPTIONS") {
      if (origin !== allowedOrigin) {
        return new Response(null, { status: 403 });
      }

      return new Response(null, {
        status: 204,
        headers: corsHeaders(allowedOrigin)
      });
    }

    if (origin && origin !== allowedOrigin) {
      return json({ error: "Origin not allowed." }, 403);
    }

    const url = new URL(request.url);

    try {
      // Health check
      if (url.pathname === "/api/health" && request.method === "GET") {
        return withCors(json({ ok: true }), allowedOrigin);
      }

      // Login
      if (url.pathname === "/api/login" && request.method === "POST") {
        const body = await readJson(request, 4096);

        if (
          !body ||
          typeof body.password !== "string" ||
          !constantTimeEqual(body.password, env.EDITOR_PASSWORD)
        ) {
          return withCors(
            json({ error: "Incorrect password." }, 401),
            allowedOrigin
          );
        }

        const token = await createSessionToken(env);

        return withCors(
          json({ token, expiresIn: 8 * 60 * 60 }),
          allowedOrigin
        );
      }

      // Protect all remaining endpoints
      if (!(await verifySession(request, env))) {
        return withCors(
          json({
            error: "Authentication required or session expired."
          }, 401),
          allowedOrigin
        );
      }

      // Session check (used by pages other than the main dashboard)
      if (url.pathname === "/api/verify" && request.method === "GET") {
        return withCors(json({ ok: true }), allowedOrigin);
      }

      // Read JSON document
      if (url.pathname === "/api/json" && request.method === "GET") {
        const stored = await env.CAISSE_KV.get(DATA_KEY);

        const data = stored
          ? JSON.parse(stored)
          : { membres: [], cotisations: [] };

        const modifiedTime = await env.CAISSE_KV.get(MODIFIED_KEY);

        return withCors(
          json({
            data,
            modifiedTime: modifiedTime || null
          }),
          allowedOrigin
        );
      }

      // Update JSON file
      if (url.pathname === "/api/json" && request.method === "PUT") {
        const body = await readJson(request, 1024 * 1024);

        if (
          !body ||
          !Object.prototype.hasOwnProperty.call(body, "data")
        ) {
          return withCors(
            json({
              error: "Request must contain a data property."
            }, 400),
            allowedOrigin
          );
        }

        const serialized = JSON.stringify(body.data);

        if (serialized === undefined) {
          return withCors(
            json({
              error: "Value cannot be serialized as JSON."
            }, 400),
            allowedOrigin
          );
        }

        if (
          new TextEncoder().encode(serialized).byteLength >
          900 * 1024
        ) {
          return withCors(
            json({
              error: "JSON document is too large (maximum 900 KB)."
            }, 413),
            allowedOrigin
          );
        }

        // 1. Back up the current document BEFORE overwriting it
        const current = await env.CAISSE_KV.get(DATA_KEY);

        const timestamp = new Date()
          .toISOString()
          .replace(/[:.]/g, "-");

        const backupKey =
          `${env.BACKUP_PREFIX || "json-backup"}-${timestamp}`;

        if (current !== null) {
          await env.CAISSE_KV.put(backupKey, current);
        }

        // 2. Update the document ONLY after the backup succeeds
        const modifiedTime = new Date().toISOString();

        await env.CAISSE_KV.put(DATA_KEY, serialized);
        await env.CAISSE_KV.put(MODIFIED_KEY, modifiedTime);

        return withCors(
          json({
            ok: true,
            backupName: current !== null ? backupKey : null,
            modifiedTime
          }),
          allowedOrigin
        );
      }

      return withCors(
        json({ error: "Not found." }, 404),
        allowedOrigin
      );

    } catch (error) {
      return withCors(
        json({
          error: error.message || "Internal server error."
        }, 500),
        allowedOrigin
      );
    }
  }
};

// ------------------------------------
// CORS
// ------------------------------------

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function withCors(response, origin) {
  const headers = new Headers(response.headers);

  for (const [key, value] of Object.entries(corsHeaders(origin))) {
    headers.set(key, value);
  }

  headers.set("Cache-Control", "no-store");

  return new Response(response.body, {
    status: response.status,
    headers
  });
}

// ------------------------------------
// JSON HELPERS
// ------------------------------------

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

async function readJson(request, maxBytes) {
  const raw = await request.text();

  if (new TextEncoder().encode(raw).byteLength > maxBytes) {
    throw new Error("Request body is too large.");
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Request body must be valid JSON.");
  }
}

// ------------------------------------
// SECURITY / SESSION
// ------------------------------------

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") {
    return false;
  }

  if (a.length !== b.length) {
    return false;
  }

  let result = 0;

  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

function b64url(bytes) {
  let binary = "";

  for (const byte of new Uint8Array(bytes)) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function hmac(message, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    {
      name: "HMAC",
      hash: "SHA-256"
    },
    false,
    ["sign"]
  );

  return crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message)
  );
}

async function createSessionToken(env) {
  const expires =
    Math.floor(Date.now() / 1000) + 8 * 60 * 60;

  const payload = b64url(
    new TextEncoder().encode(
      JSON.stringify({ exp: expires })
    )
  );

  const signature = b64url(
    await hmac(payload, env.SESSION_SECRET)
  );

  return `${payload}.${signature}`;
}

async function verifySession(request, env) {
  const header = request.headers.get("Authorization") || "";

  if (!header.startsWith("Bearer ")) {
    return false;
  }

  const token = header.slice(7);
  const parts = token.split(".");

  if (parts.length !== 2) {
    return false;
  }

  const expected = b64url(
    await hmac(parts[0], env.SESSION_SECRET)
  );

  if (!constantTimeEqual(parts[1], expected)) {
    return false;
  }

  try {
    const base64 = parts[0]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const payload = JSON.parse(atob(base64));

    return (
      Number.isInteger(payload.exp) &&
      payload.exp > Math.floor(Date.now() / 1000)
    );
  } catch {
    return false;
  }
}

