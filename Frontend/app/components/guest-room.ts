"use client";

import { useSyncExternalStore } from "react";

// غرفة النزيل تُعرَّف بالرمز السري (qr_token) المطبوع في رمز QR، وليس برقم الغرفة.
// رقم الغرفة يُحفظ للعرض فقط بعد التحقق من الرمز عبر GET /guest/rooms/{token}.
const TOKEN_KEY = "guest_room_token";
const NUMBER_KEY = "guest_room_number";
const STATUS_KEY = "guest_room_status";
const CHANGE_EVENT = "guest-room-change";

export type GuestRoomStatus = "none" | "checking" | "valid" | "invalid";
export type GuestRoom = { token: string; roomNumber: string; status: GuestRoomStatus };

const EMPTY = "||none";

/** صيغة الرمز كما يولّده الباك إند (Str::random). */
export function isPlausibleRoomToken(value: string | null): value is string {
  return !!value && /^[A-Za-z0-9]{16,64}$/.test(value);
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function setGuestRoomChecking(token: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.removeItem(NUMBER_KEY);
  sessionStorage.setItem(STATUS_KEY, "checking");
  notify();
}

export function saveGuestRoom(token: string, roomNumber: string) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(NUMBER_KEY, roomNumber);
  sessionStorage.setItem(STATUS_KEY, "valid");
  notify();
}

/** يُستدعى عند رفض الخادم للرمز (404/403)، مثلًا بعد إعادة توليده من لوحة الإدارة. */
export function markGuestRoomInvalid() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(NUMBER_KEY);
  sessionStorage.setItem(STATUS_KEY, "invalid");
  notify();
}

function snapshot() {
  const token = sessionStorage.getItem(TOKEN_KEY) ?? "";
  const status = (sessionStorage.getItem(STATUS_KEY) as GuestRoomStatus | null) ?? (token ? "valid" : "none");
  return `${token}|${sessionStorage.getItem(NUMBER_KEY) ?? ""}|${status}`;
}

function subscribe(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

export function useGuestRoom(): GuestRoom {
  const raw = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const [token, roomNumber, status] = raw.split("|");
  if (!token) return { token: "", roomNumber: "", status: status === "invalid" ? "invalid" : "none" };
  return { token, roomNumber, status: status as GuestRoomStatus };
}
