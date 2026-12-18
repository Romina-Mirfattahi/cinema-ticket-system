import { Link } from "react-router-dom";
import { useState } from "react";
import CinemaLayout from "../CinemaLayout";
import MovieCard from "../MovieCard";
import AccountSidebar from "../AccountSidebar";
import useApi, { useMutation, useResource } from "../hooks/useApi";
import "./FavoritesPage.css";

export default function FavoritesPage() {
  const films = useResource("/favorites/", { all: true });
  const { request } = useApi();
  const change = useMutation();
  const [removing, setRemoving] = useState(null);
  const [message, setMessage] = useState("");
  function remove(movie) {
    change.run(async () => {
      setRemoving(movie.id); setMessage("");
      try {
        await request("delete", `/movies/${movie.id}/favorite/`);
        setMessage(`«${movie.title}» از فهرست ذخیره‌شده حذف شد.`);
        films.refetch();
      } finally { setRemoving(null); }
    });
  }
  return <CinemaLayout><section className="favorites-page" aria-labelledby="favorites-title">
    <header className="favorites-heading"><div className="favorites-heading-copy"><span className="favorites-mark" aria-hidden="true"><Bookmark /></span><div><p className="eyebrow">مجموعه شخصی تو</p><h1 id="favorites-title">فیلم‌های ذخیره‌شده</h1><p className="favorites-description">انتخاب‌هایت برای تماشای بعدی، همه در یک جا.</p></div></div><Link className="cinema-button button-outline" to="/">کشف فیلم‌ها <span aria-hidden="true">←</span></Link></header>
    <div className="account-layout favorites-layout"><AccountSidebar /><div className="account-content">
    <p className="favorites-feedback" role="status">{message}</p>
    {films.loading && <div className="favorites-state" role="status">در حال دریافت فیلم‌های ذخیره‌شده…</div>}
    {films.error && <div className="favorites-state favorites-error" role="alert"><p>{films.error}</p><button className="cinema-button button-outline" onClick={films.refetch}>تلاش دوباره</button></div>}
    {change.error && <p className="favorites-state favorites-error" role="alert">{change.error} حذف انجام نشد؛ دوباره دکمه حذف فیلم را بزنید.</p>}
    {!films.loading && !films.error && !films.data?.length && <div className="favorites-state favorites-empty"><span className="favorites-empty-mark" aria-hidden="true"><Bookmark /></span><h2>جای فیلم‌های محبوبت اینجاست</h2><p>از صفحه هر فیلم، آن را به علاقه‌مندی‌ها اضافه کن تا برای بعد نگهش داری.</p><Link className="cinema-button button-primary" to="/">پیدا کردن فیلم بعدی <span aria-hidden="true">←</span></Link></div>}
    <div className="film-grid favorites-grid" aria-busy={change.busy}>{films.data?.map(movie => <MovieCard key={movie.id} movie={movie} actions={<><Link className="favorites-details" to={`/movie/${movie.id}`}>جزئیات و سانس‌ها <span aria-hidden="true">←</span></Link><button type="button" className="favorites-remove" disabled={change.busy} aria-label={`حذف ${movie.title} از فیلم‌های ذخیره‌شده`} onClick={() => remove(movie)}><Bookmark /><span>{removing === movie.id ? "در حال حذف…" : "حذف از فهرست"}</span></button></>} />)}</div>
    </div></div>
  </section></CinemaLayout>;
}

function Bookmark() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4-6 4Z" /></svg>;
}
