export function generateUuid() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function shortToken(length = 6) {
  return generateUuid().replace(/-/g, "").slice(0, length).toUpperCase();
}

export function generateId(prefix = "OL") {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  return `${prefix}-${stamp}${shortToken(4)}`;
}

export function generateTicketNumber() {
  const year = new Date().getFullYear();
  return `TKT-${year}-${shortToken(6)}`;
}

export function generateTransactionRef() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `TXN-${date}-${shortToken(6)}`;
}

export function generateRefundRef() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `REF-${date}-${shortToken(6)}`;
}

export function generateIdempotencyKey(action, resourceId, userId) {
  return `${action}:${resourceId}:${userId}:${Math.floor(Date.now() / 60000)}`;
}
