import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import BookingSummary from "../BookingSummary";
import api from "../lib/apiClient";
import { useMutation, useResource } from "../hooks/useApi";
import useClock from "../hooks/useClock";
import { countdown, remaining } from "../lib/time";
import DigitalTicket from "../DigitalTicket";
import CinemaLayout from "../CinemaLayout";
import { priceText } from "../lib/seats";
import "../wallet.css";
import "./CheckoutPage.css";

export default function CheckoutPage() {
  const { bookingId } = useParams();
  const url = `/bookings/${bookingId}/`;
  const { data, received, loading, error, refetch } = useResource(url);
  const now = useClock(refetch);
  const payment = useMutation();
  const [receipt, setReceipt] = useState(null);
  const [code, setCode] = useState("");
  const [quote, setQuote] = useState(null);
  const discount = useMutation();
  const wallet = useResource("/wallet/");
  const [method, setMethod] = useState("demo");
  const seconds = data ? remaining(data, now, received) : 0;
  const paymentId = data?.payment_id || (receipt?.id === bookingId && receipt.paymentId);

  function pay() {
    payment.run(async () => {
      try {
        const response = await api.post(url + "pay/", { discount_code: code.trim(), method });
        setReceipt({ id: bookingId, paymentId: response.data.payment_id });
      } finally {
        refetch();
        wallet.refetch();
      }
    });
  }

  const confirmed = data?.status === "confirmed";
  const payable = confirmed ? data.payable : quote?.payable ?? data?.payable;
  const discountAmount = confirmed ? data.discount_amount : quote?.discount_amount ?? data?.discount_amount;

  return <CinemaLayout><div className="checkout-page">
    <header className="checkout-heading"><div><Link className="checkout-back" to="/cart">بازگشت به سبد رزرو ←</Link><h1>{confirmed ? "بلیط شما آماده است" : "تکمیل رزرو و پرداخت"}</h1><p>جزئیات رزرو و مبلغ نهایی را بررسی کن.</p></div><span className="checkout-heading-icon" aria-hidden="true"><CheckoutIcon /></span></header>
    {loading && <p className="checkout-message" role="status">در حال بررسی رزرو…</p>}
    {error && <p className="checkout-message checkout-error" role="alert">{error} <button onClick={refetch}>بررسی دوباره</button></p>}
    {data && <div className="checkout-layout">
      <div className="checkout-main">
        {confirmed ? <section className="checkout-panel checkout-success"><span className="checkout-success-mark" aria-hidden="true">✓</span><h2>پرداخت با موفقیت ثبت شد</h2><p role="status">رزرو تأیید شد.{paymentId && ` شماره پیگیری: ${Number(paymentId).toLocaleString("fa-IR")}`}</p><DigitalTicket bookingId={data.id} /><Link className="cinema-button button-outline" to={`/profile?ticket=${data.id}`}>مشاهده در بلیط‌های من ←</Link></section> : seconds > 0 ? <>
          <section className="checkout-panel checkout-payment-panel"><header className="checkout-panel-heading"><div><h2>روش پرداخت</h2><p>روش پرداخت این رزرو را انتخاب کن.</p></div><div className="checkout-timer"><span>مهلت پرداخت</span><b dir="ltr">{countdown(seconds)}</b></div></header>
            <fieldset className="wallet-payment-choice"><legend className="checkout-sr-only">انتخاب روش پرداخت</legend>
              <label><input type="radio" name="payment-method" checked={method === "demo"} disabled={payment.busy} onChange={() => setMethod("demo")} /><span className="checkout-method-copy"><strong>پرداخت آزمایشی</strong><small>ثبت پرداخت نمایشی بدون برداشت بانکی</small></span><span className="checkout-method-symbol" aria-hidden="true">◇</span></label>
              <label><input type="radio" name="payment-method" checked={method === "wallet"} disabled={payment.busy} onChange={() => setMethod("wallet")} /><span className="checkout-method-copy"><strong>کیف پول تیکتینو</strong><small>موجودی: {wallet.data ? priceText(wallet.data.balance) : wallet.loading ? "در حال دریافت…" : "در دسترس نیست"}</small></span><span className="checkout-method-symbol" aria-hidden="true">▣</span></label>
              <Link className="checkout-wallet-link" to={`/wallet?returnTo=${encodeURIComponent(`/checkout/${bookingId}`)}`}>شارژ و مشاهده کیف پول ←</Link>{wallet.error && <p className="checkout-error" role="alert">{wallet.error}<button onClick={wallet.refetch}>تلاش دوباره</button></p>}
            </fieldset>
            <p className="checkout-demo-note">این نسخه آزمایشی است. پرداخت با کیف پول از موجودی آزمایشی کم می‌شود؛ برداشت بانکی انجام نمی‌شود.</p>
          </section>
          <section className="checkout-panel"><header className="checkout-panel-heading"><div><h2>کد تخفیف</h2><p>اگر کد داری، پیش از پرداخت بررسی‌اش کن.</p></div><span className="checkout-section-symbol" aria-hidden="true">٪</span></header>
            <form className="checkout-discount" onSubmit={event => { event.preventDefault(); discount.run(async () => { setQuote(null); const response = await api.post(url + "discount-quote/", { code }); setQuote(response.data); }); }}>
              <label htmlFor="discount-code" className="checkout-sr-only">کد تخفیف</label><div><input id="discount-code" dir="ltr" maxLength={40} placeholder="CINEMA10" autoComplete="off" value={code} disabled={payment.busy || discount.busy} onChange={event => { setCode(event.target.value); setQuote(null); }} /><button disabled={discount.busy || payment.busy || !code.trim()} className="cinema-button button-outline">{discount.busy ? "در حال بررسی…" : "بررسی کد"}</button></div>
              {discount.error && <p className="checkout-error" role="alert">{discount.error}</p>}
              {quote && <p className="checkout-discount-success" role="status">✓ تخفیف {priceText(quote.discount_amount)} در جمع مبلغ لحاظ شد.</p>}
              <small>اعتبار کد هنگام پرداخت دوباره بررسی می‌شود.</small>
            </form>
          </section>
          {payment.error && <p className="checkout-message checkout-error" role="alert">{payment.error} <button onClick={refetch}>بررسی وضعیت</button></p>}
        </> : <section className="checkout-panel checkout-expired"><span aria-hidden="true">◷</span><h2>این رزرو دیگر فعال نیست</h2><p>رزرو لغو یا منقضی شده است. برای ادامه، سانس و صندلی را دوباره انتخاب کن.</p><Link className="cinema-button button-primary" to={`/movie/${data.showtime_detail.movie}`}>انتخاب دوباره سانس ←</Link></section>}
      </div>
      <aside className="checkout-panel checkout-order" aria-labelledby="checkout-order-title"><header className="checkout-panel-heading"><h2 id="checkout-order-title">خلاصه رزرو</h2><span className="checkout-order-number">#{data.id.toLocaleString("fa-IR")}</span></header><div className="checkout-booking-summary"><BookingSummary booking={data} /></div>
        <dl className="checkout-amounts"><div><dt>مبلغ بلیط‌ها</dt><dd>{priceText(data.total_price)}</dd></div><div><dt>تخفیف{confirmed && data.discount_code ? ` · ${data.discount_code}` : ""}</dt><dd>{priceText(discountAmount ?? 0)}</dd></div><div className="checkout-payable"><dt>{confirmed ? "مبلغ پرداخت‌شده" : "قابل پرداخت"}</dt><dd>{priceText(payable ?? data.total_price)}</dd></div></dl>
        {!confirmed && seconds > 0 && <><button disabled={payment.busy || discount.busy} onClick={pay} className="cinema-button button-primary checkout-pay-button">{payment.busy ? "در حال ثبت…" : method === "wallet" ? "پرداخت از کیف پول" : "تأیید پرداخت آزمایشی"}<span aria-hidden="true">←</span></button><p className="checkout-order-note">بلیط پس از ثبت موفق پرداخت صادر می‌شود.</p></>}
        {data.refund_info?.refunded && <p className="checkout-order-note">استرداد به کیف پول: {priceText(data.refund_info.amount)}</p>}
      </aside>
    </div>}
  </div></CinemaLayout>;
}

function CheckoutIcon() {
  return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M3 10h18M7 15h3M15 15h2" /></svg>;
}
