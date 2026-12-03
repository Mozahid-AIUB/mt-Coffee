import api from "./axios";

// The API has no admin route that lists menus, so the admin screens read the
// same menu the employees see: GET /lunch/week returns the next working day's
// menu, or null when none is published yet.
export async function getNextMenu() {
  const res = await api.get("/lunch/week");
  return res.data.data;
}

// cutoffTime is "HH:mm" on the evening before, Bangladesh time. Left out, the
// API falls back to 22:00.
export async function createMenu(date, dishes, cutoffTime) {
  const res = await api.post("/admin/lunch/menu", {
    date,
    dishes,
    ...(cutoffTime && { cutoffTime }),
  });
  return res.data;
}

// Dishes and cut-off can be sent separately. The API refuses new dishes once
// anybody has checked in, but still allows the cut-off to move, so an admin
// can extend check-in while people are arriving.
export async function updateMenu(menuId, { dishes, cutoffTime }) {
  const res = await api.patch(`/admin/lunch/menu/${menuId}`, {
    ...(dishes && { dishes }),
    ...(cutoffTime && { cutoffTime }),
  });
  return res.data;
}

export async function deleteMenu(menuId) {
  const res = await api.delete(`/admin/lunch/menu/${menuId}`);
  return res.data;
}

// The report counts check-ins for one day. CSV export stays on the web client,
// where there is a filesystem to download to.
export async function getReport(date) {
  const res = await api.get("/admin/lunch/report", { params: { date } });
  const raw = res.data.data;
  if (!raw) return null;
  return {
    ...raw,
    total: raw.totalSelections,
    menuDishCount: raw.menuDishCount ?? 0,
    perDish: Object.entries(raw.dishCounts ?? {}).map(([name, count]) => ({
      name,
      count,
    })),
  };
}
