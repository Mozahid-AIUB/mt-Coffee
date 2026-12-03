import api from "./axios";

/**
 * Employee management, for admins.
 *
 * This used to be a mock backed by localStorage. It now talks to
 * /api/admin/users, so the list is the real roster and deactivating
 * somebody actually stops them signing in.
 */

export async function getUsers(search) {
  const res = await api.get("/admin/users", {
    params: search ? { search } : undefined,
  });
  return res.data.data;
}

// Deactivating also revokes the user's refresh tokens server-side, so their
// signed-in devices fall out within the access token's lifetime.
export async function toggleActive(userId, isActive) {
  const res = await api.patch(`/admin/users/${userId}/active`, { isActive });
  return res.data.data;
}
