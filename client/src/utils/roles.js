// Prisma maps the UserRole enum to lowercase in the database, but the client
// it generates hands back the enum name, so the API sends "ADMIN"/"EMPLOYEE".
// RolesGuard on the server compares those names exactly.
export const ROLE = {
  ADMIN: "ADMIN",
  EMPLOYEE: "EMPLOYEE",
};

export const isAdmin = (user) => user?.role === ROLE.ADMIN;

// Where each role lands after signing in
export const homePathFor = (user) =>
  isAdmin(user) ? "/admin/snacks" : "/lunch";
