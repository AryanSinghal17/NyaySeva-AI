// A production build must never silently switch logged-in users to sample data.
export const live = import.meta.env?.PROD
  ? import.meta.env.MODE !== "demo"
  : import.meta.env?.VITE_LIVE_ASSISTANT === "true";
export const demoUser = {
  name: "Gurpreet Singh",
  email: "gurpreet@example.com",
  phone: "+91 98765 43210",
};

const accountKey = "nyayseva.demo.account";
const chatKey = live ? "nyayseva.chat.id" : "nyayseva.demo.chat";

function read(key, fallback) {
  try {
    const saved = sessionStorage.getItem(key);
    return saved === null ? fallback : JSON.parse(saved);
  } catch {
    return fallback;
  }
}

function write(key, data) {
  try {
    if (data === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(data));
  } catch {
    // The app still works in memory if tab storage is disabled.
  }
}

export function initialUser() {
  if (live) return null;
  const user = read(accountKey, demoUser);
  return user?.name ? user : null;
}

export function saveUser(user) {
  write(chatKey, null);
  if (!live) write(accountKey, user || false);
}

export function loadChat() {
  return read(chatKey, null);
}

export function saveChat(chat) {
  write(chatKey, chat);
}

export async function request(
  path,
  { method = "GET", data, chatId, signal } = {},
) {
  const headers = {};
  if (chatId) headers["X-Chat-Id"] = chatId;
  let body = data;
  if (data && !(data instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }

  const response = await fetch("/api" + path, {
    method,
    body,
    headers,
    credentials: "include",
    signal,
    cache: "no-store",
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    const error = new Error(
      result?.message || "Unable to reach NyaySeva. Please try again.",
    );
    error.status = response.status;
    throw error;
  }
  return result;
}
