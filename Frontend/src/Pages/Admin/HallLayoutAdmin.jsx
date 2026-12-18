import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import useApi, { useMutation, useResource } from "../../hooks/useApi";
import SeatGrid from "../../SeatGrid";
import SeatChair from "../../SeatChair";
import { seatTypeLabels } from "../../lib/seats";
import AdminIcon from "./AdminIcon";
import "./HallLayoutAdmin.css";

const emptySeat = { row: "", number: "", map_row: "1", map_column: "1", seat_type: "standard", price_extra: "0", is_active: true };

export default function HallLayoutAdmin() {
  const { id } = useParams();
  const hall = useResource(`/halls/${id}/`);
  const seats = useResource(`/seats/?hall=${id}`, { all: true });
  return <section className="hall-designer">
    {(hall.loading || seats.loading) && <p className="admin-loading" role="status">دریافت چیدمان سالن…</p>}
    {(hall.error || seats.error) && <p role="alert" className="admin-error">{hall.error || seats.error}<button onClick={() => { hall.refetch(); seats.refetch(); }}>تلاش دوباره</button></p>}
    {hall.data && seats.data && <Editor key={id} hall={hall.data} seats={seats.data} refreshHall={hall.refetch} refreshSeats={seats.refetch} />}
  </section>;
}

function Editor({ hall, seats, refreshHall, refreshSeats }) {
  const { request } = useApi();
  const change = useMutation();
  const [config, setConfig] = useState({ ...hall, aisle_text: hall.aisle_after.join(", ") });
  const [form, setForm] = useState(emptySeat);
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState("");
  const [lastSaved, setLastSaved] = useState(null);
  const [zoom, setZoom] = useState(100);
  const setField = event => setForm({ ...form, [event.target.name]: event.target.type === "checkbox" ? event.target.checked : event.target.value });
  const layout = { hall, seats: seats.map(seat => ({ ...seat, is_available: seat.is_active, state: seat.is_active ? "free" : "blocked", unit_price: seat.price_extra })) };
  const selection = seats.find(seat => seat.id === editing);
  const selectionLabel = selection ? `${selection.row} · ${selection.number}` : "صندلی جدید";
  const dirty = Number(config.map_rows) !== hall.map_rows || Number(config.map_columns) !== hall.map_columns || config.aisle_text !== hall.aisle_after.join(", ") || config.screen_position !== hall.screen_position || config.layout_confirmed !== hall.layout_confirmed;

  function saved(message) { setNotice(message); setLastSaved(new Date()); }
  function newSeat() { setEditing(null); setForm(emptySeat); setNotice(""); }
  function saveHall(event) {
    event.preventDefault();
    change.run(async () => {
      const updated = await request("patch", `/halls/${hall.id}/`, { map_rows: Number(config.map_rows), map_columns: Number(config.map_columns), aisle_after: config.aisle_text.trim() ? config.aisle_text.split(/[,،]/).map(value => Number(value.trim())) : [], screen_position: config.screen_position, layout_confirmed: config.layout_confirmed });
      setConfig({ ...updated, aisle_text: updated.aisle_after.join(", ") });
      saved("تنظیمات نقشه ذخیره شد."); refreshHall();
    });
  }
  function saveSeat(event) {
    event.preventDefault();
    change.run(async () => {
      const data = { ...form, hall: hall.id, number: Number(form.number), map_row: Number(form.map_row), map_column: Number(form.map_column) };
      const updated = await request(editing ? "patch" : "post", editing ? `/seats/${editing}/` : "/seats/", data);
      setEditing(updated.id); setForm(Object.fromEntries(Object.keys(emptySeat).map(key => [key, updated[key] ?? emptySeat[key]])));
      saved("مشخصات صندلی ذخیره شد."); refreshSeats();
    });
  }

  return <>
    <div className="admin-page-heading hall-page-heading"><div><div className="hall-title-line"><h1>نقشه و تعرفه</h1><span className={`hall-draft-badge${hall.layout_confirmed && !dirty ? " hall-confirmed-badge" : ""}`}>{dirty ? "تغییرات ذخیره‌نشده" : hall.layout_confirmed ? "تأییدشده" : "پیش‌نویس"}</span></div><p>{hall.name} · تنظیم چیدمان و قیمت صندلی‌ها</p></div><div className="admin-heading-actions"><Link className="admin-outline-action" to="/admin/halls"><AdminIcon name="arrow" size={16} />بازگشت به سالن‌ها</Link><button type="submit" form="hall-settings" className="admin-primary-action" disabled={change.busy}>ذخیره تنظیمات نقشه</button></div></div>
    {change.error && <p className="admin-error" role="alert">{change.error}</p>}
    {notice && <p className="hall-success-message" role="status">✓ {notice}</p>}
    <form id="hall-settings" className="admin-panel hall-settings-bar" onSubmit={saveHall}>
      {[[ "map_rows", "تعداد ردیف", 40 ], [ "map_columns", "تعداد ستون", 60 ]].map(([key, label, max]) => <label className="admin-field" key={key}><span>{label}</span><input type="number" min="1" max={max} required disabled={change.busy} value={config[key]} onChange={event => setConfig({ ...config, [key]: event.target.value })} /></label>)}
      <label className="admin-field"><span>راهرو بعد از ستون‌ها</span><input dir="ltr" placeholder="مثلاً 3, 7" disabled={change.busy} value={config.aisle_text} onChange={event => setConfig({ ...config, aisle_text: event.target.value })} /></label>
      <label className="admin-field"><span>محل پرده</span><select disabled={change.busy} value={config.screen_position} onChange={event => setConfig({ ...config, screen_position: event.target.value })}><option value="front">بالای نقشه</option><option value="back">پایین نقشه</option></select></label>
      <label className="hall-confirm-layout"><input type="checkbox" checked={config.layout_confirmed} disabled={change.busy} onChange={event => setConfig({ ...config, layout_confirmed: event.target.checked })} /><span>تأیید چیدمان واقعی</span></label>
    </form>
    <div className="hall-editor-workspace">
      <section className="admin-panel hall-map-panel" aria-labelledby="hall-map-title">
        <header className="hall-map-toolbar"><div><h2 id="hall-map-title">نقشه سالن</h2><span className="admin-count-badge">{seats.length.toLocaleString("fa-IR")} صندلی از ظرفیت {hall.capacity.toLocaleString("fa-IR")}</span></div><div className="hall-zoom" aria-label="بزرگ‌نمایی نقشه"><button type="button" disabled={zoom >= 150} onClick={() => setZoom(value => Math.min(150, value + 10))} aria-label="بزرگ‌نمایی">+</button><button className="hall-zoom-reset" onClick={() => setZoom(100)} aria-label="بازنشانی بزرگ‌نمایی">{zoom.toLocaleString("fa-IR")}٪</button><button type="button" disabled={zoom <= 60} onClick={() => setZoom(value => Math.max(60, value - 10))} aria-label="کوچک‌نمایی">−</button></div></header>
        <div className="hall-canvas-viewport"><div className="hall-canvas-scale" style={{ zoom: zoom / 100 }}><SeatGrid layout={layout} cinematic editable selected={editing ? [editing] : []} busy={change.busy} onSeatClick={seat => { setEditing(seat.id); setForm(Object.fromEntries(Object.keys(emptySeat).map(key => [key, seat[key] ?? emptySeat[key]]))); setNotice(""); }} /></div></div>
        {!seats.length && <div className="hall-empty-map"><AdminIcon name="seats" size={35} /><p>نقشه هنوز صندلی ندارد. اولین صندلی را از فرم کنار ثبت کن.</p></div>}
        <div className="hall-map-legend">{[["standard", "معمولی"], ["vip", "VIP"], ["accessible", "دسترس‌پذیر"], ["blocked", "غیرفعال"], ["selected", "انتخاب‌شده"]].map(([type, label]) => <span key={type}><span className={`hall-legend-chair hall-chair-${type}`}><SeatChair />{type === "vip" && <b>★</b>}{type === "accessible" && <b>♿</b>}</span>{label}</span>)}</div>
        <p className="hall-map-hint">آخرین چیدمان ذخیره‌شده نمایش داده می‌شود. جای خالی و راهروها حفظ می‌شوند.</p>
      </section>
      <aside className="admin-panel hall-seat-inspector" aria-labelledby="seat-inspector-title">
        <header className="admin-panel-header"><h2 id="seat-inspector-title">مشخصات صندلی</h2><span className="hall-selection-badge" dir="auto">{selectionLabel}</span></header>
        <div className={`hall-selected-chair hall-chair-${form.seat_type}`}><SeatChair /></div>
        <form onSubmit={saveSeat} className="hall-seat-form">
          <div className="hall-seat-coordinates"><label className="admin-field"><span>برچسب ردیف</span><input required maxLength={10} disabled={change.busy} name="row" value={form.row} onChange={setField} /></label>
          {[[ "number", "شماره صندلی", 2147483647 ], [ "map_row", "ردیف نقشه", hall.map_rows ], [ "map_column", "ستون نقشه", hall.map_columns ]].map(([key, label, max]) => <label className="admin-field" key={key}><span>{label}</span><input required name={key} type="number" min="1" max={max} value={form[key]} onChange={setField} disabled={change.busy} /></label>)}</div>
          <label className="admin-field hall-inspector-type"><span>نوع صندلی</span><select name="seat_type" value={form.seat_type} onChange={setField} disabled={change.busy}>{Object.entries(seatTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="admin-field"><span>افزایش قیمت · تومان</span><input required name="price_extra" type="number" min="0" max="99999999.99" step="0.01" value={form.price_extra} onChange={setField} disabled={change.busy} /><small>نسبت به قیمت پایه هر سانس</small></label>
          <label className="hall-sale-switch"><span>قابل فروش</span><input type="checkbox" role="switch" name="is_active" checked={form.is_active} onChange={setField} disabled={change.busy} /><span className="hall-switch-track" aria-hidden="true" /></label>
          <button disabled={change.busy} className="admin-primary-action">{change.busy ? "در حال ذخیره…" : editing ? "ذخیره صندلی" : "ثبت صندلی جدید"}</button>
          <button type="button" className="admin-outline-action" disabled={change.busy} onClick={newSeat}><AdminIcon name="plus" size={17} />افزودن صندلی جدید</button>
        </form>
        <p className="hall-inspector-note">موقعیت و شماره صندلی دارای سابقه رزرو قابل تغییر نیست. تعرفه جدید مبلغ رزروهای قبلی را تغییر نمی‌دهد.</p>
      </aside>
    </div>
    <footer className="hall-editor-status"><div><span>انتخاب‌شده: <strong>{selectionLabel}</strong></span>{selection && <><span>ردیف نقشه: {selection.map_row.toLocaleString("fa-IR")}</span><span>ستون: {selection.map_column.toLocaleString("fa-IR")}</span></>}</div><span>{lastSaved ? `آخرین ذخیره این صفحه · ${lastSaved.toLocaleTimeString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" })}` : "چیدمان ثبت‌شده سالن"}</span></footer>
  </>;
}
