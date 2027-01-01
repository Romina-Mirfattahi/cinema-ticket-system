// src/Pages/Admin/AdminDashboard.jsx
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useResource } from "../../hooks/useApi";
import { displayTime } from "../../lib/time";
import AdminIcon from "./AdminIcon";

const labels = { confirmed: "تأییدشده", pending: "در انتظار", canceled: "لغوشده", expired: "منقضی‌شده" };
const number = value => Number(value).toLocaleString("fa-IR", { maximumFractionDigits: 2 });
const ranges = { week: "۷ روز اخیر", month: "۳۰ روز اخیر", year: "۳۶۵ روز اخیر" };

export default function AdminDashboard() {
  const [range, setRange] = useState("week");
  const stats = useResource(`/admin/dashboard/?range=${range}`);
  const data = stats.data;
  return <div className="admin-dashboard">
    <div className="admin-page-heading"><div><h1>نمای کلی</h1><p>خلاصه فروش و برنامه اکران</p></div><div className="admin-heading-actions"><label className="admin-range"><AdminIcon name="calendar" /><span className="sr-only">بازه گزارش</span><select value={range} onChange={event => setRange(event.target.value)}>{Object.entries(ranges).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><Link className="admin-primary-action" to="/admin/showtimes?create=1"><AdminIcon name="plus" />افزودن سانس</Link></div></div>
    {stats.loading && <div className="admin-loading" role="status">دریافت اطلاعات واقعی داشبورد…</div>}
    {stats.error && <div className="admin-error" role="alert">{stats.error}<button onClick={stats.refetch}>تلاش دوباره</button></div>}
    {data && <>
      <div className="admin-metrics">
        <Metric label="درآمد خالص فروش" value={number(data.revenue)} unit="تومان" icon="coins" note={data.revenue_growth === null ? "دوره قبلی بدون درآمد خالص" : `${number(Math.abs(data.revenue_growth))}٪ ${Number(data.revenue_growth) >= 0 ? "بیشتر" : "کمتر"} از دوره هم‌اندازه قبلی`} />
        <Metric label="رزرو موفق" value={number(data.statuses.confirmed)} icon="ticket" note="رزروهای تأییدشده در بازه انتخابی" />
        <Metric label="سانس‌های امروز" value={number(data.today_shows)} icon="calendar" note="بر اساس روز جاری تهران" />
        <Metric label="اشغال امروز" value={data.occupancy === null ? "—" : number(data.occupancy) + "٪"} icon="users" note={data.occupancy === null ? "امروز سانسی با صندلی ثبت نشده" : "صندلی‌های فروخته‌شده از ظرفیت ثبت‌شده"} />
      </div>
      <div className="admin-chart-row">
        <section className="admin-panel admin-sales-panel"><header className="admin-panel-header"><div><h2>روند فروش</h2><p>پرداخت موفق منهای وجه استردادشده · تومان</p></div><div className="admin-chart-tabs">{["week", "month"].map(value => <button key={value} aria-pressed={range === value} onClick={() => setRange(value)}>{value === "week" ? "هفتگی" : "ماهانه"}</button>)}</div></header><RevenueChart trend={data.trend} /></section>
        <section className="admin-panel"><header className="admin-panel-header"><div><h2>وضعیت رزروها</h2><p>{ranges[range]}</p></div></header><BookingDonut statuses={data.statuses} /></section>
      </div>
      <SalesTransactions key={range} data={data} />
      <div className="admin-bottom-row">
        <section className="admin-panel admin-reservations"><header className="admin-panel-header"><div><h2>آخرین رزروها</h2><p>آخرین ثبت‌ها از همه سوابق</p></div><Link to="/admin/bookings">مشاهده همه ←</Link></header><div className="admin-table-scroll"><table className="admin-recent-table"><thead><tr><th>فیلم</th><th>مشتری</th><th>شماره رزرو</th><th>زمان سانس</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>{data.recent_bookings.map(booking => <tr key={booking.id}><td><div className="admin-film-cell">{booking.poster ? <img src={booking.poster} alt="" width="32" height="42" loading="lazy" onError={event => { event.currentTarget.style.visibility = "hidden"; }} /> : <span className="admin-poster-fallback"><AdminIcon name="film" /></span>}<strong>{booking.movie}</strong></div></td><td>{booking.customer}</td><td><span dir="ltr">#{booking.id}</span></td><td>{displayTime(booking.start_time)}</td><td className="admin-money">{number(booking.amount)} <small>تومان</small></td><td><span className={`admin-status admin-status-${booking.status}`}>{labels[booking.status] || booking.status}</span></td></tr>)}</tbody></table></div>{!data.recent_bookings.length && <p className="admin-empty">هنوز رزروی ثبت نشده است.</p>}</section>
        <section className="admin-panel admin-today-panel"><header className="admin-panel-header"><h2>برنامه امروز</h2><Link to="/admin/showtimes">همه سانس‌ها ←</Link></header>
          <div className="admin-today-list">{data.upcoming_today.map(show => <article className="admin-today-session" key={show.id}><div className="admin-session-title"><time dateTime={show.start_time}>{new Date(show.start_time).toLocaleTimeString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" })}</time><div><h3>{show.movie}</h3><p>{show.hall}</p></div></div><div className="admin-session-occupancy"><span>{show.capacity ? number(Math.round(show.occupied / show.capacity * 100)) + "٪ اشغال" : "بدون صندلی ثبت‌شده"}</span><progress max={show.capacity || 1} value={show.occupied} aria-label={`ظرفیت اشغال‌شده ${show.movie}`} /></div></article>)}</div>
          {!data.upcoming_today.length && <div className="admin-empty"><AdminIcon name="calendar" size={30} /><p>امروز سانس پیش‌رویی ثبت نشده است.</p><Link to="/admin/showtimes">مدیریت برنامه اکران ←</Link></div>}
          <div className="admin-reviews-callout"><AdminIcon name="message" /><span>{number(data.pending_reviews)} نظر در انتظار بررسی</span><Link className="admin-primary-action" to="/admin/film-content?tab=reviews">بررسی نظرها</Link></div>
        </section>
      </div>
      <footer className="admin-report-footer"><span>{number(data.catalog.movies)} فیلم · {number(data.catalog.cinemas)} سینما</span><span>آخرین دریافت · {displayTime(data.server_time)}</span><button onClick={stats.refetch}><AdminIcon name="refresh" size={15} />تازه‌سازی گزارش</button></footer>
    </>}
  </div>;
}

function Metric({ label, value, unit, icon, note }) {
  return <article className="admin-metric"><div className="admin-metric-top"><span>{label}</span><AdminIcon name={icon} size={25} /></div><strong>{value}{unit && <small>{unit}</small>}</strong><p>{note}</p></article>;
}

function SalesTransactions({ data }) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(data.transactions.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const rows = data.transactions.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return <section className="admin-panel admin-sales-transactions">
    <header className="admin-panel-header">
      <div>
        <h2>ریز پرداخت‌ها و استردادها</h2>
        <p>{ranges[data.range]} · زمان تراکنش به وقت تهران</p>
      </div>
    </header>
    <dl className="admin-sales-totals">
      <div><dt>جمع پرداخت‌های موفق</dt><dd>{number(data.paid)} تومان</dd></div>
      <div><dt>جمع استردادها</dt><dd>{number(data.refunded)} تومان</dd></div>
      <div><dt>درآمد خالص فروش</dt><dd>{number(data.revenue)} تومان</dd></div>
    </dl>
    {rows.length ? <>
      <div className="admin-table-scroll">
        <table className="admin-booking-table">
          <thead><tr>{["نوع تراکنش", "شماره رزرو", "فیلم", "زمان تراکنش", "اثر بر درآمد"].map(title =>
            <th key={title} scope="col">{title}</th>
          )}</tr></thead>
          <tbody>{rows.map(row => <tr key={`${row.kind}-${row.id}`}>
            <td>{row.kind === "refund" ? "استرداد" : "پرداخت موفق"}</td>
            <td><span className="admin-booking-id" dir="ltr">#{row.booking_id}</span></td>
            <td>{row.movie}</td>
            <td><time dateTime={row.created_at}>{displayTime(row.created_at)}</time></td>
            <td className="admin-money"><strong dir="ltr">{Number(row.amount) > 0 ? "+" : ""}{number(row.amount)}</strong> <small>تومان</small></td>
          </tr>)}</tbody>
        </table>
      </div>
      {totalPages > 1 && <nav className="admin-pagination" aria-label="صفحه‌بندی تراکنش‌های فروش">
        <span>{number(data.transactions.length)} تراکنش</span>
        <div>
          <button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>قبلی</button>
          <span>{number(currentPage)} از {number(totalPages)}</span>
          <button disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>بعدی</button>
        </div>
      </nav>}
    </> : <p className="admin-empty">در این بازه پرداخت موفق یا استردادی ثبت نشده است.</p>}
  </section>;
}

function RevenueChart({ trend }) {
  const gradient = useId().replaceAll(":", "");
  const amounts = trend.map(day => Number(day.amount));
  const max = Math.max(...amounts, 0);
  const min = Math.min(...amounts, 0);
  if (!max && !min) return <div className="admin-chart-empty"><AdminIcon name="coins" size={34} /><p>خالص فروش روزانه در این بازه صفر است.</p><span>برای دیدن سوابق قبلی، بازه گزارش را تغییر بده.</span></div>;
  const top = 15, bottom = 215, left = 64, right = 704;
  const peak = max * 1.15;
  const floor = min * 1.15;
  const yFor = amount => bottom - (amount - floor) / (peak - floor) * (bottom - top);
  const points = amounts.map((amount, index) => ({ x: left + index / Math.max(1, amounts.length - 1) * (right - left), y: yFor(amount) }));
  const line = points.map((p, index) => `${index ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = line + ` L${right},${yFor(0)} L${left},${yFor(0)} Z`;
  const labelStep = Math.max(1, Math.ceil(trend.length / 7));
  return <div className="admin-revenue-chart"><svg viewBox="0 0 720 250" role="img" aria-label={`نمودار فروش ${trend.length} روز؛ مجموع ${number(amounts.reduce((a, b) => a + b, 0))} تومان`}>
    <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#E88B9E" stopOpacity=".45" /><stop offset="100%" stopColor="#BC354F" stopOpacity=".03" /></linearGradient></defs>
    {[0, 1, 2, 3, 4].map(i => { const y = bottom - i / 4 * (bottom - top); return <g key={i}><line x1={left} x2={right} y1={y} y2={y} stroke="#93768133" /><text x={left - 10} y={y + 4} textAnchor="end">{(floor + (peak - floor) * i / 4).toLocaleString("fa-IR", { notation: "compact", maximumFractionDigits: 1 })}</text></g>; })}
    <path d={area} fill={`url(#${gradient})`} /><path d={line} fill="none" stroke="#F3A4B5" strokeWidth="2.5" strokeLinejoin="round" />
    {points.filter((_, index) => index % labelStep === 0 || index === points.length - 1).map((p, index) => <circle key={index} cx={p.x} cy={p.y} r="3" fill="#F9C2CE" />)}
    {trend.map((day, index) => index % labelStep === 0 && <text key={day.date} x={points[index].x} y="240" textAnchor="middle">{new Date(day.date + "T12:00:00+03:30").toLocaleDateString("fa-IR", { month: "short", day: "numeric", timeZone: "Asia/Tehran" })}</text>)}
  </svg><details className="admin-chart-values"><summary>مشاهده ارقام روزانه</summary><div>{trend.map(day => <p key={day.date}>{new Date(day.date + "T12:00:00+03:30").toLocaleDateString("fa-IR")} <strong>{number(day.amount)} تومان</strong></p>)}</div></details></div>;
}

function BookingDonut({ statuses }) {
  const total = Object.values(statuses).reduce((sum, count) => sum + count, 0);
  const confirmed = total ? statuses.confirmed / total * 100 : 0;
  const pending = total ? statuses.pending / total * 100 : 0;
  const canceled = total ? statuses.canceled / total * 100 : 0;
  const background = total ? `conic-gradient(#BC354F 0% ${confirmed}%, #F3A4B5 ${confirmed}% ${confirmed + pending}%, #8D727B ${confirmed + pending}% ${confirmed + pending + canceled}%, #575156 ${confirmed + pending + canceled}% 100%)` : "#484047";
  return <div className="admin-reservation-chart"><div className="admin-donut" style={{ background }} role="img" aria-label={`${number(total)} رزرو در بازه انتخابی`}><div><strong>{number(total)}</strong><span>کل رزروها</span></div></div><ul className="admin-donut-legend">{Object.entries(labels).map(([state, label]) => <li key={state}><span className={`admin-legend-dot dot-${state}`} /><span>{label}</span><strong>{number(statuses[state])}</strong></li>)}</ul>{!total && <p className="admin-empty-caption">در این بازه رزروی ثبت نشده است.</p>}</div>;
}
