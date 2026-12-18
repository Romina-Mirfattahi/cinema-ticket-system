import { Link, NavLink, useNavigate } from "react-router-dom";
import { currentUser, logout } from "./lib/apiClient";
import BrandLogo from "./BrandLogo";
import { useCity } from "./LocationContext";
import "./cinema.css";

export default function CinemaLayout({ children }) {
  const navigate = useNavigate();
  const signedIn = Boolean(localStorage.getItem("access_token"));
  const user = currentUser();
  const city = useCity();
  return <div className="cinema-app" dir="rtl">
    <a className="skip-content" href="#cinema-content">رفتن به محتوا</a>
    <header className="cinema-header">
      <Link to="/" className="cinema-brand" aria-label="Ticketino، خانه"><BrandLogo /></Link>
      <nav className="cinema-nav" aria-label="منوی اصلی">
        <NavLink to="/" end>فیلم‌ها</NavLink>
        {signedIn && <NavLink to="/profile">حساب من</NavLink>}
        {signedIn && <NavLink to="/favorites">علاقه‌مندی‌ها</NavLink>}
        {signedIn && user?.role === "admin" && <NavLink to="/admin">مدیریت سینما</NavLink>}
      </nav>
      <div className="header-actions">
        <button className="header-city" onClick={city.open} aria-label={`تغییر شهر، ${city.city || "انتخاب نشده"}`}><span aria-hidden="true">⌖</span><span>{city.city || "انتخاب شهر"}</span></button>
        {signedIn ? <>
          <Link className="cinema-button button-outline" to="/cart">سبد رزرو</Link>
          <button className="text-button" onClick={() => { logout(); navigate("/login"); }}>خروج</button>
        </> : <Link className="cinema-button button-outline" to="/login">ورود / ثبت‌نام</Link>}
      </div>
    </header>
    <main id="cinema-content" className="cinema-content">{children}</main>
    <footer className="cinema-footer"><Link to="/" className="footer-brand" aria-label="Ticketino، خانه"><BrandLogo /></Link><span>فیلمت را پیدا کن. جای خودت را انتخاب کن.</span><Link to="/cart">رزروهای من</Link></footer>
  </div>;
}
