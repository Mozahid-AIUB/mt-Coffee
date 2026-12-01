// Prisma maps the UserRole enum to lowercase in the database, but the client
// it generates hands back the enum name, so the API sends "ADMIN"/"EMPLOYEE".
// RolesGuard on the server compares those names exactly.
export const ROLE = {
  ADMIN: "ADMIN",
  EMPLOYEE: "EMPLOYEE",
};

export const isAdmin = (user) => user?.role === ROLE.ADMIN;

// Where each role lands after signing in. The paths are expo-router routes,
// which is why they differ from the web client's.
export const homeRouteFor = (user) =>
  isAdmin(user) ? "/(admin)/orders" : "/(tabs)/lunch";
