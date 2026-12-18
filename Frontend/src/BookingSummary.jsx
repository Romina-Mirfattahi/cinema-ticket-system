import { displayTime } from "./lib/time";
import { priceText, seatTypeLabels } from "./lib/seats";

export default function BookingSummary({ booking }) {
  const show = booking.showtime_detail;
  return <div className="space-y-2 text-right">
    <strong>{show.movie_title}</strong>
    <p>{show.cinema_name} · {show.hall_name} · {displayTime(show.start_time)}</p>
    <p>{booking.seats_detail.map(s => `ردیف ${s.row}، صندلی ${s.number}`).join(" / ")}</p>
    {booking.line_items?.some(item => item.unit_price !== null) && <ul className="space-y-1">{booking.line_items.map(item => { const seat = booking.seats_detail.find(s => s.id === item.seat_id); return <li key={item.seat_id}>ردیف {seat?.row} · {seat?.number} · {seatTypeLabels[item.seat_type]} · {priceText(item.unit_price)}</li>; })}</ul>}
    <p>{Number(booking.total_price).toLocaleString("fa-IR")} تومان</p>
  </div>;
}
