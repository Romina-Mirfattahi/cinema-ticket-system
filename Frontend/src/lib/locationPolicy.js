export function requiresCustomerCity(signedIn, account) {
  return Boolean(signedIn && account?.role !== "admin" && !account?.is_staff && !account?.is_superuser);
}
