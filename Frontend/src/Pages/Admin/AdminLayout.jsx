import { useState } from "react";
import { currentUser, logout } from "../../lib/apiClient";
// src/Pages/Admin/AdminLayout.jsx
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useResource } from "../../hooks/useApi";
import BrandLogo from "../../BrandLogo";
import AdminIcon from "./AdminIcon";
import "./admin.css";

const NAV = [
  { to: "/admin", label: "داشبورد", icon: "grid", end: true },
  { to: "/admin/movies", label: "فیلم‌ها", icon: "film" },
  { to: "/admin/film-content", label: "محتوا و نظرها", icon: "message" },
  { to: "/admin/cinemas", label: "سینماها", icon: "building" },
  { to: "/admin/halls", label: "سالن‌ها", icon: "seats" },
  { to: "/admin/showtimes", label: "سانس‌ها", icon: "calendar" },
  { to: "/admin/bookings", label: "رزروها", icon: "ticket" },
  { to: "/admin/discounts", label: "کدهای تخفیف", icon: "coins" },
  { to: "/admin/users", label: "کاربران", icon: "users" },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = currentUser() || {};
  const [search, setSearch] = useState("");
  const reviews = useResource("/reviews/?status=pending");
  const pending = reviews.data?.count;
  const current = NAV.find(item => item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)) || NAV[0];
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username || "مدیر سیستم";
  return <div className="admin-shell" dir="rtl">
    <a className="admin-skip" href="#admin-content">رفتن به محتوای مدیریت</a>
    {/* Sidebar */}
    <aside className="admin-sidebar">
      <Link className="admin-brand" to="/admin" aria-label="Ticketino، داشبورد"><BrandLogo /><span>مدیریت سینما</span></Link>
      <nav className="admin-navigation" aria-label="منوی مدیریت">{NAV.map(({ to, label, icon, end }) => <NavLink key={to} to={to} end={end} onClick={reviews.refetch} className={({ isActive }) => isActive ? "admin-nav-link active" : "admin-nav-link"}><AdminIcon name={icon} /><span>{label}</span></NavLink>)}</nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-manager"><span className="admin-avatar" aria-hidden="true">{name.slice(0, 1)}</span><div><strong>{name}</strong><span>مدیر سیستم</span></div></div>
        <Link className="admin-sidebar-action" to="/"><AdminIcon name="arrow" /><span>بازگشت به سایت</span></Link>
        <Link className="admin-sidebar-action" to="/admission"><AdminIcon name="ticket" /><span>کنترل ورود</span></Link>
        <button className="admin-sidebar-action admin-logout" onClick={() => { logout(); navigate("/login"); }}><AdminIcon name="logout" /><span>خروج</span></button>
      </div>
    </aside>
    {/* Main content: only this section scrolls */}
    <div className="admin-workspace">
      <header className="admin-topbar">
        <p className="admin-breadcrumb">مدیریت <span>/</span> <strong>{current.label}</strong></p>
        <form className="admin-search" role="search" onSubmit={event => { event.preventDefault(); navigate("/admin/movies?search=" + encodeURIComponent(search.trim())); }}><AdminIcon name="search" /><input aria-label="جست‌وجو در فیلم‌ها" value={search} onChange={event => setSearch(event.target.value)} placeholder="جست‌وجو در فیلم‌ها…" /><button type="submit">جست‌وجو</button></form>
        <div className="admin-topbar-actions"><Link className="admin-notification" to="/admin/film-content?tab=reviews" aria-label={pending ? `${pending} نظر در انتظار بررسی` : "بررسی نظرها"}><AdminIcon name="bell" />{pending > 0 && <span className="admin-notification-dot" />}</Link><span className="admin-avatar admin-avatar-small" title={name} aria-label={name}>{name.slice(0, 1)}</span></div>
      </header>
      <main id="admin-content" className="admin-main"><Outlet /></main>
    </div>
  </div>;
}
