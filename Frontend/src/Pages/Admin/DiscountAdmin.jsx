import { useState } from "react";
import { useMutation, usePage } from "../../hooks/useApi";
import api from "../../lib/apiClient";
import { displayTime } from "../../lib/time";
import "../../ticketing.css";

const empty = { code: "", kind: "percent", value: "10", max_amount: "", minimum: "0", starts_at: "", ends_at: "", usage_limit: "100", per_user_limit: "1" };
export default function DiscountAdmin() {
  const list = usePage("/discounts/");
  const change = useMutation();
  const [form, setForm] = useState(empty);
  const [notice, setNotice] = useState("");
  function field(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  function save(event) {
    event.preventDefault();
    change.run(async () => {
      await api.post("/discounts/", { ...form, max_amount: form.max_amount || null, starts_at: new Date(form.starts_at).toISOString(), ends_at: new Date(form.ends_at).toISOString() });
      setForm(empty); setNotice("کد تخفیف ثبت شد."); list.refetch();
    });
  }
  return <section><header className="admin-page-heading"><div><h1>کدهای تخفیف</h1><p>اعتبار، سقف و تعداد استفاده؛ مبلغ‌ها به تومان</p></div><span className="admin-count-badge">{list.count.toLocaleString("fa-IR")} کد</span></header>
    <form className="admin-panel discount-admin-form" onSubmit={save}>
      <label className="admin-field"><span>کد لاتین</span><input required pattern="[A-Za-z0-9_-]{3,40}" dir="ltr" name="code" value={form.code} onChange={field} disabled={change.busy} /></label>
      <label className="admin-field"><span>نوع تخفیف</span><select name="kind" value={form.kind} onChange={field} disabled={change.busy}><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت</option></select></label>
      {[["value", "مقدار", "0.01"], ["max_amount", "سقف تخفیف (اختیاری)", "0.01"], ["minimum", "حداقل خرید", "0"], ["usage_limit", "تعداد استفاده کل", "1"], ["per_user_limit", "تعداد برای هر کاربر", "1"]].map(([name, label, min]) => <label className="admin-field" key={name}><span>{label}</span><input type="number" min={min} step={name.includes("limit") ? "1" : "0.01"} required={name !== "max_amount"} name={name} value={form[name]} onChange={field} disabled={change.busy} /></label>)}
      {[["starts_at", "شروع اعتبار"], ["ends_at", "پایان اعتبار"]].map(([name, label]) => <label className="admin-field" key={name}><span>{label} · ساعت دستگاه</span><input required type="datetime-local" name={name} value={form[name]} onChange={field} disabled={change.busy} /></label>)}
      <button className="admin-primary-action" disabled={change.busy}>ثبت کد تخفیف</button>
    </form>
    {notice && <p role="status">{notice}</p>}{change.error && <p className="admin-error" role="alert">{change.error}</p>}{list.error && <p className="admin-error" role="alert">{list.error}<button onClick={list.refetch}>تلاش دوباره</button></p>}{list.loading && <p role="status">دریافت کدها…</p>}
    <div className="discount-admin-list">{list.rows.map(item => <article key={item.id} className="admin-panel discount-admin-item"><div><strong dir="ltr">{item.code}</strong><p>{Number(item.value).toLocaleString("fa-IR")} {item.kind === "percent" ? "درصد" : "تومان"} · سقف: {item.max_amount ? Number(item.max_amount).toLocaleString("fa-IR") : "بدون سقف جداگانه"}</p><p>{displayTime(item.starts_at)} تا {displayTime(item.ends_at)}</p><p>کل: {item.usage_limit} · هر کاربر: {item.per_user_limit}</p></div><button className="admin-outline-action" disabled={change.busy} onClick={() => change.run(async () => { await api.patch(`/discounts/${item.id}/`, { active: !item.active }); list.refetch(); })}>{item.active ? "غیرفعال کردن" : "فعال کردن"}</button></article>)}</div>
    {!list.loading && !list.error && !list.count && <p className="admin-empty">هنوز کدی ثبت نشده است.</p>}
    <div className="admin-pagination"><button disabled={!list.hasPrev} onClick={() => list.setPage(value => value - 1)}>قبلی</button><span>{list.page} / {list.totalPages}</span><button disabled={!list.hasNext} onClick={() => list.setPage(value => value + 1)}>بعدی</button></div>
  </section>;
}
