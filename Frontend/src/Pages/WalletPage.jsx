import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CinemaLayout from "../CinemaLayout";
import AccountSidebar from "../AccountSidebar";
import { useMutation, useResource } from "../hooks/useApi";
import api from "../lib/apiClient";
import { priceText } from "../lib/seats";
import { displayTime } from "../lib/time";
import "../wallet.css";

const labels = { topup: "شارژ آزمایشی", payment: "پرداخت بلیط", refund: "استرداد بلیط" };
export default function WalletPage() {
  const [page, setPage] = useState(1);
  const wallet = useResource(`/wallet/?page=${page}`);
  const change = useMutation();
  const [amount, setAmount] = useState("100000");
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState("");
  const [params] = useSearchParams();
  const returnTo = params.get("returnTo");
  function topup(event) {
    event.preventDefault();
    change.run(async () => {
      await api.post("/wallet/", { amount, key });
      setNotice("شارژ آزمایشی ثبت شد؛ مبلغی از حساب بانکی کسر نشده است.");
      setKey(crypto.randomUUID()); wallet.refetch();
    });
  }
  return <CinemaLayout><div className="account-page wallet-page"><header className="account-heading"><h1>کیف پول</h1>{/^\/checkout\/\d+$/.test(returnTo || "") ? <Link className="account-home-link" to={returnTo}>بازگشت به پرداخت ←</Link> : <Link className="account-home-link" to="/profile?tab=tickets">بلیط‌های من ←</Link>}</header><div className="account-layout"><AccountSidebar /><div className="account-content">
    <section className="account-panel wallet-balance"><span>موجودی قابل استفاده</span><strong>{wallet.data ? priceText(wallet.data.balance) : "—"}</strong><p>برای پرداخت بلیط و دریافت وجه استردادشده</p></section>
    {notice && <p className="user-message" role="status">{notice}</p>}
    {(wallet.error || change.error) && <p className="user-message message-error" role="alert">{wallet.error || change.error}<button onClick={wallet.refetch}>تازه‌سازی</button></p>}
    <section className="account-panel"><div className="account-panel-heading"><div><h2>شارژ کیف پول</h2><p>شارژ این نسخه آزمایشی است؛ پرداخت بانکی انجام نمی‌شود.</p></div></div><form className="wallet-topup" onSubmit={topup}><label htmlFor="wallet-amount">مبلغ به تومان<input id="wallet-amount" type="number" required min="1000" max="10000000" step="0.01" value={amount} disabled={change.busy} onChange={event => { setAmount(event.target.value); setKey(crypto.randomUUID()); setNotice(""); }} /></label><button className="user-primary" disabled={change.busy}>{change.busy ? "در حال ثبت…" : "شارژ آزمایشی"}</button></form></section>
    <section className="account-panel"><div className="account-panel-heading"><div><h2>تاریخچه تراکنش‌ها</h2><p>شارژ، خرید و بازگشت وجه</p></div><button className="account-subtle-button" onClick={wallet.refetch}>تازه‌سازی</button></div>{wallet.loading && <p role="status">دریافت تراکنش‌ها…</p>}{wallet.data?.count === 0 && <p className="wallet-empty">هنوز تراکنشی ثبت نشده است.</p>}<div className="wallet-history">{wallet.data?.results.map(row => <article key={row.id}><div><strong>{labels[row.kind]}</strong><time dateTime={row.created_at}>{displayTime(row.created_at)}</time><small>تراکنش #{row.id}{row.payment_id && ` · رسید ${row.payment_id}`}</small></div><span className={row.kind === "payment" ? "wallet-debit" : "wallet-credit"} dir="auto">{Number(row.amount) > 0 ? "+" : ""}{priceText(row.amount)}</span></article>)}</div>{wallet.data && wallet.data.count > 20 && <nav className="wallet-pagination" aria-label="صفحه تراکنش‌ها"><button disabled={page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button><span>{page.toLocaleString("fa-IR")}</span><button disabled={page * 20 >= wallet.data.count} onClick={() => setPage(value => value + 1)}>بعدی</button></nav>}</section>
  </div></div></div></CinemaLayout>;
}
