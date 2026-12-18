import { Link, useLocation } from "react-router-dom";
import { useResource } from "./hooks/useApi";
import { currentUser } from "./lib/apiClient";
import "./user-pages.css";

export default function AccountSidebar({ user, bookingCount }) {
  const location = useLocation();
  const profile = useResource(user ? null : "/profile/");
  const history = useResource(bookingCount === undefined ? "/bookings/?mine=1" : null);
  const account = user || profile.data || currentUser() || {};
  const name = [account.first_name, account.last_name].filter(Boolean).join(" ") || account.username || "حساب من";
  const count = bookingCount ?? history.data?.count ?? (Array.isArray(history.data) ? history.data.length : null);
  const params = new URLSearchParams(location.search);
  const tickets = params.has("ticket") || params.get("tab") === "tickets";
  const links = [
    ["/profile", "اطلاعات حساب", "◉", location.pathname === "/profile" && !tickets],
    ["/profile?tab=tickets", "بلیط‌های من", count != null ? Number(count).toLocaleString("fa-IR") : "—", location.pathname === "/profile" && tickets],
    ["/favorites", "فیلم‌های ذخیره‌شده", "♡", location.pathname === "/favorites"],
    ["/cart", "سبد رزرو", "←", location.pathname === "/cart"],
    ["/wallet", "کیف پول", "◇", location.pathname === "/wallet"],
  ];
  return <aside className="account-sidebar"><div className="account-identity"><span className="account-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><strong>{name}</strong>{account.username && <span className="account-handle" dir="ltr">@{account.username}</span>}</div><nav className="account-nav" aria-label="بخش‌های حساب">{links.map(([to, label, icon, active]) => <Link key={to} to={to} aria-current={active ? "page" : undefined}><span>{label}</span>{to.includes("tickets") ? <small>{icon}</small> : <span aria-hidden="true">{icon}</span>}</Link>)}</nav><div className="account-sidebar-note"><span aria-hidden="true">✦</span><p>یک جای خوب، برای فیلم بعدی.</p></div></aside>;
}
