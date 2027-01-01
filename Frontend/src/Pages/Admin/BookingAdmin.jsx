import { useState } from "react";
import api from "../../lib/apiClient";
import { useMutation, usePage } from "../../hooks/useApi";
import { displayTime } from "../../lib/time";
import AdminIcon from "./AdminIcon";

const labels = { pending: "در انتظار پرداخت", confirmed: "تأییدشده", canceled: "لغوشده", expired: "منقضی‌شده" };

export default function BookingAdmin() {
  const [range, setRange] = useState("all");
  const list = usePage(range === "week" ? "/bookings/?range=week" : "/bookings/");
  const change = useMutation();

  function changeRange(event) {
    setRange(event.target.value);
    list.setPage(1);
  }

  function cancel(id) {
    if (!confirm("این رزرو موقت لغو شود؟")) return;
    change.run(async () => {
      try { await api.post(`/bookings/${id}/cancel/`); }
      finally { list.refetch(); }
    });
  }

  return <section className="admin-bookings-page">
    <div className="admin-page-heading">
      <div><h1>مدیریت رزروها</h1><p>سوابق خرید، وضعیت پرداخت و رزروهای موقت</p></div>
      <div className="admin-heading-actions">
        <label className="admin-range">
          <AdminIcon name="calendar" />
          <span className="sr-only">بازهٔ تاریخ ثبت رزرو</span>
          <select value={range} onChange={changeRange} disabled={change.busy}>
            <option value="all">همه رزروها</option>
            <option value="week">۷ روز اخیر</option>
          </select>
        </label>
        <button className="admin-outline-action" onClick={list.refetch} disabled={change.busy}><AdminIcon name="refresh" size={17} />تازه‌سازی فهرست</button>
      </div>
    </div>
    {(list.error || change.error) && <p role="alert" className="admin-error">{list.error || change.error}<button onClick={list.refetch}>تلاش دوباره</button></p>}
    <section className="admin-panel admin-bookings-panel"><header className="admin-panel-header"><div><h2>{range === "week" ? "رزروهای ۷ روز اخیر" : "همه رزروها"}</h2><p>مبالغ به تومان · زمان‌ها به وقت تهران</p></div><span className="admin-count-badge">{list.loading || list.error ? "…" : list.count.toLocaleString("fa-IR") + " رزرو"}</span></header>
      {list.loading && <p className="admin-inline-state" role="status">دریافت رزروها…</p>}
      {!list.loading && !list.error && !list.count && <div className="admin-content-empty"><AdminIcon name="ticket" size={38} /><h2>{range === "week" ? "در ۷ روز اخیر رزروی ثبت نشده است" : "هنوز رزروی ثبت نشده است"}</h2></div>}
      <div className="admin-table-scroll"><table className="admin-booking-table"><thead><tr>{["شماره رزرو", "مشتری", "فیلم و سالن", "تاریخ ثبت رزرو", "زمان سانس", "مبلغ", "وضعیت", "عملیات"].map(title => <th scope="col" key={title}>{title}</th>)}</tr></thead><tbody>{list.rows.map(booking => <tr key={booking.id}>
        <td><span className="admin-booking-id" dir="ltr">#{booking.id}</span></td>
        <td><div className="admin-booking-customer"><span className="admin-avatar admin-avatar-small" aria-hidden="true">{booking.user.slice(0, 1)}</span><span>{booking.user}</span></div></td>
        <td><div className="admin-booking-film"><strong>{booking.showtime_detail.movie_title}</strong><span>{booking.showtime_detail.cinema_name} · {booking.showtime_detail.hall_name}</span></div></td>
        <td><time dateTime={booking.created_at}>{displayTime(booking.created_at)}</time></td>
        <td><time dateTime={booking.showtime_detail.start_time}>{displayTime(booking.showtime_detail.start_time)}</time></td>
        <td className="admin-money"><strong>{Number(booking.total_price).toLocaleString("fa-IR", { maximumFractionDigits: 2 })}</strong><small> تومان</small></td>
        <td><span className={`admin-status admin-status-${booking.status}`}>{labels[booking.status] || booking.status}</span></td>
        <td>{booking.status === "pending" ? <button className="admin-cancel-booking" disabled={change.busy} onClick={() => cancel(booking.id)}>لغو رزرو موقت</button> : <span className="admin-no-action">—</span>}</td>
      </tr>)}</tbody></table></div>
      <nav className="admin-pagination" aria-label="صفحه‌بندی رزروها"><span>{list.count.toLocaleString("fa-IR")} رزرو</span><div><button disabled={!list.hasPrev || change.busy} onClick={() => list.setPage(list.page - 1)}>قبلی</button><span>{list.page.toLocaleString("fa-IR")} از {list.totalPages.toLocaleString("fa-IR")}</span><button disabled={!list.hasNext || change.busy} onClick={() => list.setPage(list.page + 1)}>بعدی</button></div></nav>
    </section>
  </section>;
}
