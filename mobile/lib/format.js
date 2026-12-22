const DAY = 86400000;
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

export function toDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}
export function dayLabel(iso) {
  const d = toDate(iso);
  if (!d) return "Date not set";
  const diff = Math.round((startOfDay(d) - startOfDay(new Date())) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
export function timeLabel(iso) {
  const d = toDate(iso);
  return d ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";
}
/** Which sky a ride leaves under. */
export function skyFor(iso) {
  const d = toDate(iso);
  if (!d) return "day";
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 16.5) return "day";
  if (h >= 16.5 && h < 19.5) return "dusk";
  return "night";
}
export const TIMES = [
  { key: "any", label: "Any time", test: () => true },
  { key: "morning", label: "Morning", test: (h) => h >= 5 && h < 12 },
  { key: "afternoon", label: "Afternoon", test: (h) => h >= 12 && h < 17 },
  { key: "evening", label: "Evening", test: (h) => h >= 17 && h < 21 },
  { key: "night", label: "Night", test: (h) => h >= 21 || h < 5 },
];
export const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "";
export const initials = (n) => {
  const p = String(n || "?").trim().split(/\s+/);
  return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
};
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const isWomenOnly = (g) => String(g?.preference).toUpperCase() === "FEMALE_ONLY";
