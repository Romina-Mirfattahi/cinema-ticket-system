import { seatTypeLabels, priceText } from "./lib/seats";
import "./seats.css";
import SeatChair from "./SeatChair";

export default function SeatGrid({ layout, selected = [], onSeatClick, busy = false, editable = false, cinematic = false }) {
  const hall = layout.hall;
  const aisles = [...hall.aisle_after].sort((a, b) => a - b);
  const column = value => value + 1 + aisles.filter(after => after < value).length;
  const tracks = ["32px"];
  for (let c = 1; c <= hall.map_columns; c++) { tracks.push("46px"); if (aisles.includes(c)) tracks.push("24px"); }
  const screen = <div className="auditorium-screen"><span>پرده سینما</span></div>;
  const labels = new Map(layout.seats.map(seat => [seat.map_row, seat.row]));
  return <div className="auditorium-scroll" tabIndex={0} role="region" aria-label="نقشه سالن، برای دیدن همه صندلی‌ها افقی حرکت کنید">
    <div className="auditorium-floor" style={{ width: "max-content", minWidth: "100%" }}>
      {hall.screen_position === "front" && screen}
      <div className="physical-seats" dir="ltr" style={{ gridTemplateColumns: tracks.join(" "), gridTemplateRows: `repeat(${hall.map_rows}, 54px)` }}>
        {[...labels].map(([row, label]) => <span key={row} className="seat-row-label" style={{ gridRow: row, gridColumn: 1 }}>{label}</span>)}
        {aisles.map(after => <span key={after} className="seat-aisle" style={{ gridRow: `1 / span ${hall.map_rows}`, gridColumn: column(after) + 1 }} aria-label="راهرو" />)}
        {layout.seats.map(seat => {
          const active = selected.includes(seat.id);
          return <button key={seat.id} type="button" style={{ gridRow: seat.map_row, gridColumn: column(seat.map_column) }}
            className={`physical-seat${cinematic ? " seat-cinematic" : ""} seat-${seat.seat_type} state-${seat.state || "free"}${active ? " seat-selected" : ""}`}
            disabled={busy || (!editable && !seat.is_available)} aria-pressed={active}
            aria-label={`ردیف ${seat.row} صندلی ${seat.number}، ${seatTypeLabels[seat.seat_type]}، ${priceText(seat.unit_price)}، ${active ? "انتخاب شما" : seat.is_available ? "آزاد" : "غیرقابل رزرو"}`}
            title={`${seatTypeLabels[seat.seat_type]} · ${editable ? "افزایش قیمت: " : ""}${priceText(seat.unit_price)}`} onClick={() => onSeatClick?.(seat)}>
            {cinematic && <SeatChair />}
            <span>{active ? "✓" : seat.state === "held" ? "◷" : ["sold", "blocked", "closed"].includes(seat.state) ? "×" : seat.seat_type === "accessible" ? "♿" : seat.seat_type === "vip" ? "★" : ""}</span>
            <strong>{Number(seat.number).toLocaleString("fa-IR")}</strong>
          </button>;
        })}
      </div>
      {hall.screen_position === "back" && screen}
    </div>
  </div>;
}
