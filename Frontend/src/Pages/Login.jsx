import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { login } from "../lib/apiClient";
import { useMutation } from "../hooks/useApi";
import BrandLogo from "../BrandLogo";
import "../user-pages.css";

export default function Login() {
  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const change = useMutation();
  const navigate = useNavigate();
  const location = useLocation();

  function submit(event) {
    event.preventDefault();
    change.run(async () => {
      await login(form);
      const from = location.state?.from || new URLSearchParams(location.search).get("from") || "/";
      const destination = /^\/(?![/\\])/.test(from) ? from : "/";
      navigate(destination, { replace: true });
    });
  }

  return <div dir="rtl" className="auth-page">
    <header className="auth-header"><Link className="auth-brand" to="/" aria-label="Ticketino، خانه"><BrandLogo /></Link><Link to="/">بازگشت به فیلم‌ها ←</Link></header>
    <main className="auth-main">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-heading"><div className="login-logo"><BrandLogo iconOnly /></div><h1 id="login-title">خوش برگشتی</h1><p>برای رزرو بلیط وارد حساب شو.</p></div>
        <form onSubmit={submit} className="login-form">
          <label htmlFor="login-username">نام کاربری<input id="login-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={form.username} disabled={change.busy} onChange={event => setForm({ ...form, username: event.target.value })} placeholder="نام کاربری" /></label>
          <div><div className="login-password-label"><label htmlFor="login-password">رمز عبور</label><Link to="/forgot-password">فراموش کردی؟</Link></div>
            <div className="login-password"><input id="login-password" name="password" autoComplete="current-password" type={showPassword ? "text" : "password"} required value={form.password} disabled={change.busy} onChange={event => setForm({ ...form, password: event.target.value })} placeholder="رمز عبور" /><button type="button" aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? "پنهان" : "نمایش"}</button></div>
          </div>
          {change.error && <p className="user-message message-error" role="alert">{change.error}</p>}
          <button className="user-primary" disabled={change.busy}>{change.busy ? "در حال ورود…" : "ورود به حساب ←"}</button>
        </form>
        <p className="login-register">حساب نداری؟ <Link to="/register">ثبت‌نام کن</Link></p>
      </section>
      <p className="auth-caption">فیلمت را پیدا کن. جای خودت را انتخاب کن.</p>
    </main>
  </div>;
}
