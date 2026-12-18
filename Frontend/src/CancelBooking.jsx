import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "./hooks/useApi";
import api from "./lib/apiClient";
import { priceText } from "./lib/seats";
import "./wallet.css";

export default function CancelBooking({ booking, onCancelled }) {
  const change = useMutation();
  const [quote, setQuote] = useState(null);
  const info = booking.refund_info;
  function preview() {
    change.run(async () => {
      const response = await api.get(`/bookings/${booking.id}/refund-quote/`);
      setQuote(response.data);
    });
  }
  function cancel() {
    if (booking.status === "pending" && !confirm("این رزرو پرداخت‌نشده بدون جریمه لغو شود؟")) return;
    change.run(async () => {
      await api.post(`/bookings/${booking.id}/cancel/`);
      setQuote(null); onCancelled();
    });
  }
  if (info?.refunded) return <p className="refund-note">استرداد به کیف پول: {priceText(info.amount)} · جریمه: {priceText(info.penalty)} · <Link to="/wallet">مشاهده کیف پول ←</Link></p>;
  if (!["pending", "confirmed"].includes(booking.status)) return null;
  return <div className="booking-cancellation">
    {booking.status === "pending" ? <button className="refund-button" disabled={change.busy} onClick={cancel}>لغو رزرو</button> : info?.eligible ? <button className="refund-button" disabled={change.busy} onClick={preview}>لغو و استرداد بلیط</button> : <p className="refund-note">{info?.reason || "این بلیط قابل استرداد نیست."}</p>}
    {quote && <div className="refund-preview"><p>با لغو این بلیط، تمام صندلی‌های رزرو آزاد می‌شوند.</p><p>جریمه ۱۰٪: <strong>{priceText(quote.penalty)}</strong></p><p>واریز به کیف پول: <strong>{priceText(quote.refund_amount)}</strong></p><small>لغو فقط تا ۲ ساعت پیش از شروع سانس مجاز است؛ شرایط هنگام ثبت دوباره بررسی می‌شود.</small><div><button className="user-primary" disabled={change.busy} onClick={cancel}>تأیید لغو و استرداد</button><button className="refund-button" disabled={change.busy} onClick={() => setQuote(null)}>انصراف</button></div></div>}
    {change.error && <p className="user-message message-error" role="alert">{change.error}</p>}
  </div>;
}
