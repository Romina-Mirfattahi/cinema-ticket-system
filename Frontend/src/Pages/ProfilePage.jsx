import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { currentUser } from "../lib/apiClient";
import { countdown, displayTime, remaining } from "../lib/time";
import useApi, { useMutation, useResource } from "../hooks/useApi";
import useClock from "../hooks/useClock";
import CinemaLayout from "../CinemaLayout";
import BookingSummary from "../BookingSummary";
import BrandLogo from "../BrandLogo";
import DigitalTicket from "../DigitalTicket";
import AccountSidebar from "../AccountSidebar";
import CancelBooking from "../CancelBooking";
import "../user-pages.css";

const statusLabels = { pending: "در انتظار پرداخت", confirmed: "تأییدشده", canceled: "لغوشده", expired: "منقضی‌شده" };

export default function ProfilePage() {
  const [params, setParams] = useSearchParams();
  const ticket = Number(params.get("ticket")) || null;
  const activeTab = ticket || params.get("tab") === "tickets" ? "tickets" : "account";
  const profile = useResource("/profile/");
  const history = useResource("/bookings/?mine=1", { all: true });
  const now = useClock(history.refetch);
  const [success, setSuccess] = useState("");
  const user = profile.data || currentUser() || {};
  const bookings = (history.data || []).map(booking => ({ ...booking, status: booking.status === "pending" && remaining(booking, now, history.received) <= 0 ? "expired" : booking.status }));
  const confirmed = bookings.filter(booking => booking.status === "confirmed").length;

  return <CinemaLayout><div className="account-page">
    <header className="account-heading"><h1>حساب کاربری</h1><Link className="account-home-link" to="/">کشف فیلم‌ها ←</Link></header>
    <div className="account-layout">
      <AccountSidebar user={user} bookingCount={history.data ? bookings.length : null} />
      <div className="account-content">
        <dl className="account-stats"><div><dt>همه رزروها</dt><dd>{history.data ? bookings.length.toLocaleString("fa-IR") : "—"}</dd></div><div><dt>رزرو تأییدشده</dt><dd>{history.data ? confirmed.toLocaleString("fa-IR") : "—"}</dd></div><div><dt>دسترسی سریع</dt><dd><Link to="/favorites">علاقه‌مندی‌ها ←</Link></dd></div></dl>
        {success && <p className="user-message" role="status">{success}</p>}
        {activeTab === "account" ? <section className="account-panel" aria-labelledby="account-form-title">
          <div className="account-panel-heading"><div><h2 id="account-form-title">اطلاعات شخصی</h2><p>راه‌های ارتباطی و مشخصات حسابت را به‌روز نگه دار.</p></div><span className="account-section-mark" aria-hidden="true">01</span></div>
          {profile.loading && <p role="status">دریافت اطلاعات حساب…</p>}
          {profile.error && <p className="user-message message-error" role="alert">{profile.error}<button onClick={profile.refetch}>تلاش دوباره</button></p>}
          {profile.data && <ProfileForm key={profile.received} user={profile.data} onSaved={() => { setSuccess("اطلاعات حساب ذخیره شد."); profile.refetch(); }} />}
        </section> : <section className="account-panel" aria-labelledby="account-tickets-title">
          <div className="account-panel-heading"><div><h2 id="account-tickets-title">بلیط‌ها و رزروهای من</h2><p>جزئیات خریدها و وضعیت پرداخت، یک‌جا.</p></div><button className="account-subtle-button" onClick={history.refetch}>تازه‌سازی</button></div>
          {history.loading && <p role="status">دریافت رزروها…</p>}
          {history.error && <p className="user-message message-error" role="alert">{history.error}<button onClick={history.refetch}>تلاش دوباره</button></p>}
          {!history.loading && !history.error && !bookings.length && <div className="account-empty"><span aria-hidden="true">◇</span><h3>جای اولین بلیطت خالی است</h3><p>فیلم بعدی را انتخاب کن؛ رزروت اینجا می‌ماند.</p><Link className="user-primary" to="/">دیدن فیلم‌ها</Link></div>}
          <div className="account-tickets">{bookings.map(booking => {
            const show = booking.showtime_detail;
            const open = ticket === booking.id;
            return <article className="account-ticket" key={booking.id}>
              <div className="account-ticket-top"><span className="ticket-number">رزرو #{booking.id}</span><span className={`account-status status-${booking.status}`}>{statusLabels[booking.status] || booking.status}</span></div>
              <div className="account-ticket-main"><span className="ticket-stub" aria-hidden="true"><BrandLogo iconOnly /></span><div className="ticket-film-info"><h3>{show.movie_title}</h3><p>{show.cinema_name} · {show.hall_name}</p><time dateTime={show.start_time}>{displayTime(show.start_time)}</time></div><strong className="ticket-price">{Number(booking.total_price).toLocaleString("fa-IR")}<small>تومان</small></strong></div>
              <div className="account-ticket-actions"><button className="account-subtle-button" aria-expanded={open} aria-controls={`booking-details-${booking.id}`} onClick={() => setParams({ tab: "tickets", ...(open ? {} : { ticket: String(booking.id) }) })}>{open ? "بستن جزئیات −" : "جزئیات رزرو +"}</button>
                {booking.status === "pending" && <Link className="account-pay-link" to={`/checkout/${booking.id}`}>ادامه پرداخت · <span dir="ltr">{countdown(remaining(booking, now, history.received))}</span></Link>}
                {booking.status === "confirmed" && <span className="ticket-seat-count">{booking.seats_detail.length.toLocaleString("fa-IR")} صندلی</span>}
              </div>
              <CancelBooking booking={booking} onCancelled={() => { setSuccess(booking.status === "pending" ? "رزرو بدون جریمه لغو شد." : "بلیط لغو شد؛ مبلغ پس از کسر ۱۰٪ جریمه به کیف پول برگشت."); history.refetch(); }} />
              <div className="account-ticket-details" id={`booking-details-${booking.id}`} hidden={!open}><BookingSummary booking={booking} /><p>ثبت رزرو · {displayTime(booking.created_at)}</p>{booking.payment_id && <p>شماره پیگیری · {booking.payment_id}</p>}{Number(booking.discount_amount) > 0 && <p>تخفیف {booking.discount_code} · {Number(booking.discount_amount).toLocaleString("fa-IR")} تومان · پرداخت‌شده {Number(booking.payable).toLocaleString("fa-IR")} تومان</p>}{booking.status === "pending" && booking.expires_at && <p>پایان مهلت · {displayTime(booking.expires_at)}</p>}{open && booking.status === "confirmed" && <DigitalTicket bookingId={booking.id} />}</div>
            </article>;
          })}</div>
        </section>}
      </div>
    </div>
  </div></CinemaLayout>;
}

function ProfileForm({ user, onSaved }) {
  const { request } = useApi();
  const change = useMutation();
  const [form, setForm] = useState({ first_name: user.first_name || "", last_name: user.last_name || "", email: user.email || "", phone_number: user.phone_number || "" });
  function update(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  function save(event) {
    event.preventDefault();
    change.run(async () => {
      const updated = await request("PUT", "/profile/", form);
      const previous = currentUser() || {};
      localStorage.setItem("user", JSON.stringify({ ...previous, ...updated, role: previous.role || "user" }));
      onSaved();
    });
  }
  return <form className="account-form" onSubmit={save}>
    <div className="account-username"><span>نام کاربری</span><strong dir="ltr">{user.username}</strong><small>نام کاربری قابل تغییر نیست.</small></div>
    <div className="account-form-grid"><label>نام<input name="first_name" autoComplete="given-name" maxLength={150} value={form.first_name} onChange={update} disabled={change.busy} placeholder="نام شما" /></label><label>نام خانوادگی<input name="last_name" autoComplete="family-name" maxLength={150} value={form.last_name} onChange={update} disabled={change.busy} placeholder="نام خانوادگی شما" /></label><label>ایمیل<input name="email" dir="ltr" type="email" required autoComplete="email" value={form.email} onChange={update} disabled={change.busy} placeholder="you@example.com" /></label><label>شماره تماس<input name="phone_number" dir="ltr" type="tel" autoComplete="tel" maxLength={15} value={form.phone_number} onChange={update} disabled={change.busy} placeholder="09xxxxxxxxx" /></label></div>
    {change.error && <p className="user-message message-error" role="alert">{change.error}</p>}
    <div className="account-form-footer"><p>اطلاعات تماس برای پیگیری رزروها استفاده می‌شود.</p><button className="user-primary" disabled={change.busy}>{change.busy ? "در حال ذخیره…" : "ذخیره تغییرات"}</button></div>
  </form>;
}
