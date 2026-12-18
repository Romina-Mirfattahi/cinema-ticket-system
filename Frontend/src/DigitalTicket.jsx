import { useMutation, useResource } from "./hooks/useApi";
import api from "./lib/apiClient";
import "./ticketing.css";

export default function DigitalTicket({ bookingId }) {
  const ticket = useResource(`/bookings/${bookingId}/ticket/`);
  const download = useMutation();
  function pdf() {
    download.run(async () => {
      const response = await api.get(`/bookings/${bookingId}/ticket/?output=pdf`, { responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url; link.download = `ticketino-${bookingId}.pdf`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  return <section className="digital-ticket" aria-label="بلیط دیجیتال">
    {ticket.loading && <p role="status">صدور بلیط…</p>}
    {ticket.error && <p role="alert">{ticket.error} <button onClick={ticket.refetch}>تلاش دوباره</button></p>}
    {ticket.data && <><img width="180" height="180" alt="QR بلیط برای کنترل ورود" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(ticket.data.qr_svg)}`} /><div><h3>بلیط دیجیتال Ticketino</h3><p>این کد ورود تمام صندلی‌های این رزرو است. آن را خصوصی نگه دارید.</p><code dir="ltr">{ticket.data.code}</code><p>{ticket.data.used_at ? "ورود این بلیط ثبت شده است." : "هنوز استفاده نشده"}</p><button className="user-primary" onClick={pdf} disabled={download.busy}>{download.busy ? "آماده‌سازی…" : "دانلود بلیط PDF"}</button></div></>}
    {download.error && <p role="alert">دریافت PDF انجام نشد. دوباره تلاش کنید.</p>}
  </section>;
}
