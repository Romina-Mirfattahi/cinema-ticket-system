import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useResource } from "../hooks/useApi";
import api from "../lib/apiClient";
import { displayTime } from "../lib/time";
import { selectionTotal, priceText, seatTypeLabels } from "../lib/seats";
import CinemaLayout from "../CinemaLayout";
import SeatGrid from "../SeatGrid";

export default function SeatSelection() {
  const { showtimeId } = useParams();
  return <SeatMap key={showtimeId} id={showtimeId} />;
}

function SeatMap({ id }) {
  const navigate = useNavigate();
  const show = useResource(`/showtimes/${id}/`, { guest: true });
  const seats = useResource(`/showtimes/${id}/seat-map/`, { guest: true });
  const booking = useMutation();
  const suggestion = useMutation();
  const [chosen, setChosen] = useState([]);
  const [count, setCount] = useState("2");
  const [type, setType] = useState("any");
  const [notice, setNotice] = useState("");
  const refreshSeats = seats.refetch;
  useEffect(() => {
    const update = () => { if (!document.hidden) refreshSeats(); };
    const timer = setInterval(update, 15000);
    window.addEventListener("focus", update);
    return () => { clearInterval(timer); window.removeEventListener("focus", update); };
  }, [refreshSeats]);
  const layout = seats.data;
  const selected = (layout?.seats || []).filter(seat => seat.is_available && chosen.includes(seat.id));
  const changed = chosen.some(seatId => !selected.some(seat => seat.id === seatId));
  const busy = booking.busy || suggestion.busy;
  function retry() { show.refetch(); seats.refetch(); }
  function reserve() {
    booking.run(async () => {
      try {
        const response = await api.post("/bookings/", { showtime: show.data.id, seats: selected.map(seat => seat.id) });
        navigate(`/checkout/${response.data.id}`);
      } catch (error) { seats.refetch(); throw error; }
    });
  }
  return <CinemaLayout>
    {show.data && <Link className="back-link" to={`/movie/${show.data.movie}`}>بازگشت به سانس‌های فیلم ←</Link>}
    {(show.error || seats.error) && <div className="cinema-notice notice-error" role="alert">{show.error || seats.error}<button onClick={retry}>تلاش دوباره</button></div>}
    {(show.loading || seats.loading) && <p role="status">دریافت نقشه سالن…</p>}
    {show.data && layout && <>
      <header className="seat-page-header"><div><p className="eyebrow">قدم بعدی، جای تو روی پرده بزرگ</p><h1>{show.data.movie_title}</h1><p>{show.data.cinema_name} · {show.data.hall_name} · {displayTime(show.data.start_time)}</p></div><div className="capacity-pill"><strong>{layout.available_count.toLocaleString("fa-IR")}</strong> صندلی آزاد از {layout.sellable_capacity.toLocaleString("fa-IR")}</div></header>
      {!layout.hall.layout_confirmed && <p className="muted">این نقشه اولیه از صندلی‌های ثبت‌شده ساخته شده؛ موقعیت فیزیکی و راهروها هنوز به تأیید مدیر نرسیده‌اند.</p>}
      <div className="seat-booking-layout"><section className="seat-map-panel">
        <div className="seat-legend"><span>□ معمولی</span><span>★ VIP</span><span>♿ دسترس‌پذیر</span><span>✓ انتخاب شما</span><span>◷ رزرو موقت</span><span>× فروخته‌شده / غیرفعال</span></div>
        <SeatGrid layout={layout} selected={selected.map(seat => seat.id)} busy={busy} onSeatClick={seat => { const ids = selected.map(s => s.id); setChosen(ids.includes(seat.id) ? ids.filter(value => value !== seat.id) : [...ids, seat.id]); setNotice(""); }} />
        {!layout.seats.length && <p className="cinema-notice">هنوز صندلی‌ای برای این سالن ثبت نشده است.</p>}
        <div className="seat-map-footer"><span className="muted">وضعیت هر ۱۵ ثانیه تازه می‌شود؛ پیشنهاد، رزرو محسوب نمی‌شود.</span><button className="text-button" disabled={busy} onClick={seats.refetch}>تازه‌سازی نقشه</button></div>
      </section><aside className="seat-purchase-panel">
        <h2>یک جای خوب پیشنهاد بده</h2><form className="seat-suggest-form" onSubmit={event => { event.preventDefault(); suggestion.run(async () => {
          const response = await api.get(`/showtimes/${id}/suggest-seats/`, { params: { count, type } });
          setChosen(response.data.seat_ids); seats.refetch(); setNotice("صندلی‌های کنار هم پیشنهاد شدند. برای نگه‌داشتن آن‌ها رزرو را ثبت کن.");
        }); }}><label>تعداد نفرات<input type="number" min="1" max="10" required value={count} onChange={event => setCount(event.target.value)} /></label><label>نوع صندلی<select value={type} onChange={event => setType(event.target.value)}><option value="any">همه انواع</option>{Object.entries(seatTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button disabled={busy || !layout.available_count} className="cinema-button button-outline">{suggestion.busy ? "در حال بررسی…" : "پیشنهاد صندلی کنار هم"}</button></form>
        {(booking.error || suggestion.error) && <p role="alert" className="notice-error">{booking.error || suggestion.error}</p>}
        {notice && <p role="status">{notice}</p>}
        {changed && <p role="alert">بعضی انتخاب‌ها دیگر آزاد نیستند و از مبلغ حذف شدند. نقشه را بررسی کن.</p>}
        <h2>انتخاب‌های تو</h2><div className="selected-seats-list">{selected.map(seat => <div key={seat.id}><span>ردیف {seat.row} · {seat.number} <small>{seatTypeLabels[seat.seat_type]}</small></span><strong>{priceText(seat.unit_price)}</strong></div>)}</div>
        {!selected.length && <p className="muted">روی صندلی آزاد بزن یا از پیشنهاد استفاده کن.</p>}
        <div className="seat-total" aria-live="polite"><span>{selected.length.toLocaleString("fa-IR")} بلیط</span><strong>{priceText(selectionTotal(selected))}</strong></div>
        <button className="cinema-button button-primary" disabled={!selected.length || busy || Boolean(seats.error)} onClick={reserve}>{booking.busy ? "در حال ثبت رزرو…" : "رزرو و ادامه پرداخت"}</button>
        <p className="muted">قیمت قطعی در سرور محاسبه می‌شود. مهلت رزرو پس از ثبت آغاز می‌شود.</p>
        <Link to="/cart">مشاهده سبد رزروهای من</Link>
      </aside></div>
    </>}
  </CinemaLayout>;
}
