export const num = (value) =>
  Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
export const peso = (value) =>
  Number(value || 0).toLocaleString("en-PH", {
    style: "currency",
    currency: "PHP",
  });
export const todayISO = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
export const manilaToday = todayISO;
export const dateOnly = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })
    : "—";
export const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila" })
    : "—";
