import { useEffect } from "react";
import { Link } from "react-router-dom";
import BookingSummary from "../BookingSummary";
import CinemaLayout from "../CinemaLayout";
import AccountSidebar from "../AccountSidebar";
import { priceText, selectionTotal } from "../lib/seats";
import "./CartPage.css";
import api from "../lib/apiClient";
import { useMutation, useResource } from "../hooks/useApi";
import useClock from "../hooks/useClock";
import { countdown, remaining } from "../lib/time";

export default function CartPage() {
  const { data = [], error, loading, received, refetch } = useResource("/bookings/cart/");
  const change = useMutation();
  const now = useClock(refetch);
  const items = data.filter(b => remaining(b, now, received) > 0);
  const expired = items.length < data.length;
  useEffect(() => {
    if (expired) refetch();
  }, [expired, refetch]);

  function cancel(id) {
    if (!confirm("رزرو لغو شود؟")) return;
    change.run(async () => {
      await api.post(`/bookings/${id}/cancel/`);
      refetch();
    });
  }

  return <CinemaLayout><div className="account-page cart-page">
    <header className="account-heading"><h1>سبد رزرو</h1><Link className="account-home-link" to="/">کشف فیلم‌ها ←</Link></header>
    <div className="account-layout"><AccountSidebar /><div className="account-content">
      <section className="account-panel cart-intro"><div><h2>رزروهای در انتظار پرداخت</h2><p>صندلی‌ها تا پایان مهلت برای تو نگه داشته می‌شوند.</p></div><span className="cart-count">{loading || error ? "—" : items.length.toLocaleString("fa-IR")} رزرو</span></section>
      {loading && <p className="user-message" role="status">در حال دریافت رزروها…</p>}
      {(error || change.error) && <p className="user-message message-error" role="alert">{error || change.error} <button onClick={refetch}>بازخوانی سبد</button></p>}
      {!loading && !error && !items.length && <section className="account-panel account-empty"><span aria-hidden="true">◇</span><h2>سبد رزروت خالی است</h2><p>فیلمی انتخاب کن و صندلی دلخواهت را رزرو کن.</p><Link className="user-primary" to="/">دیدن فیلم‌ها</Link></section>}
      <div className="cart-reservations">{items.map(b => <article key={b.id} className="account-panel cart-reservation">
        <header><span>رزرو #{b.id.toLocaleString("fa-IR")}</span><span className="account-status status-pending">در انتظار پرداخت</span></header>
        <div className="cart-booking-summary"><BookingSummary booking={b} /></div>
        <footer><div className="cart-countdown"><span>مهلت پرداخت</span><b dir="ltr">{countdown(remaining(b, now, received))}</b></div><div className="cart-actions"><button className="cart-cancel" disabled={change.busy} onClick={() => cancel(b.id)}>لغو رزرو</button><Link className="user-primary" to={`/checkout/${b.id}`}>ادامه پرداخت ←</Link></div></footer>
      </article>)}</div>
      {items.length > 0 && <section className="account-panel cart-total"><div><span>جمع رزروهای فعال</span><strong>{priceText(selectionTotal(items.map(b => ({ unit_price: b.total_price }))))}</strong></div><p>هر رزرو جدا پرداخت می‌شود. کد تخفیف را در مرحله پرداخت وارد کن.</p></section>}
    </div></div>
  </div></CinemaLayout>;
}
