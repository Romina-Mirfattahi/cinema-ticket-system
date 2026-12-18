import { useState } from "react";
import { Link } from "react-router-dom";
import Trailer from "./Trailer";
import useApi, { useMutation, useResource } from "./hooks/useApi";

import { screeningLabels } from "./lib/filmContent";
import "./FilmCommunity.css";
const statuses = { pending: "در انتظار بررسی", published: "منتشرشده", rejected: "منتشر نشده؛ می‌توانی ویرایش کنی" };

export default function FilmCommunity({ movie, refresh }) {
  const signedIn = Boolean(localStorage.getItem("access_token"));
  const { request } = useApi();
  const change = useMutation();
  const reviews = useResource(`/reviews/?movie=${movie.id}&status=published`, { guest: true, all: true });
  const own = useResource(signedIn ? `/reviews/?movie=${movie.id}&mine=1` : null, { all: true });
  const favorite = useResource(signedIn ? `/movies/${movie.id}/favorite/` : null);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState("5");
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const mine = own.data?.[0];
  function update() { own.refetch(); reviews.refetch(); refresh(); }

  return <section className="film-content-section">
    <div className="film-content-heading"><div><p className="eyebrow">بیشتر درباره فیلم</p><h2>پشت قاب</h2></div>
      {signedIn ? <button disabled={change.busy || favorite.loading || Boolean(favorite.error)} className="cinema-button button-outline" aria-pressed={Boolean(favorite.data?.is_favorite)} onClick={() => change.run(async () => {
        await request(favorite.data?.is_favorite ? "delete" : "post", `/movies/${movie.id}/favorite/`);
        favorite.refetch();
      })}>{favorite.data?.is_favorite ? "♥ ذخیره‌شده · حذف از علاقه‌مندی" : "♡ افزودن به علاقه‌مندی"}</button> : <Link className="cinema-button button-outline" to="/login">ورود برای ذخیره فیلم</Link>}
    </div>
    {favorite.error && <p role="alert">{favorite.error}<button onClick={favorite.refetch}>تلاش دوباره</button></p>}
    <dl className="film-info-grid">{[["کارگردان", movie.director], ["بازیگران", movie.cast], ["کشور", movie.country], ["زبان", movie.language], ["رده سنی", movie.age_rating === "all" ? "همه سنین" : movie.age_rating && `+${movie.age_rating}`], ["اکران", screeningLabels[movie.screening_status]]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "هنوز ثبت نشده"}</dd></div>)}</dl>
    {movie.trailer_url ? <Trailer movie={movie} /> : <p className="muted">تریلر هنوز اضافه نشده است.</p>}
    {movie.images?.length > 0 && <div><h3>قاب‌های فیلم</h3><div className="film-gallery">{movie.images.map(image => <figure key={image.id}><a href={image.image} target="_blank" rel="noreferrer"><img src={image.image} alt={image.caption || `تصویری از ${movie.title}`} loading="lazy" /></a>{image.caption && <figcaption>{image.caption}</figcaption>}</figure>)}</div></div>}
    <div className="film-content-heading"><h2>تماشاگرها چه می‌گویند؟</h2><span className="rating-summary">{movie.rating_count ? `${Number(movie.average_rating).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} از ۵ · ${movie.rating_count.toLocaleString("fa-IR")} رأی` : "هنوز امتیازی منتشر نشده"}</span></div>
    {change.error && <p role="alert" className="notice-error">{change.error}</p>}
    {notice && <p role="status">{notice}</p>}
    {signedIn ? <div className="review-editor">
      {own.loading && <p role="status">دریافت نظر شما…</p>}
      {own.error && <p role="alert">{own.error}<button onClick={own.refetch}>تلاش دوباره</button></p>}
      {mine && !editing && <article className="own-review"><header className="own-review-heading"><div><h3>نظر شما</h3><span className={`own-review-status review-status-${mine.status}`}>{statuses[mine.status]}</span></div><span className="own-review-rating"><span aria-hidden="true">★</span> {Number(mine.rating).toLocaleString("fa-IR")} از ۵</span></header><p className="review-text">{mine.text}</p><div className="own-review-actions"><button type="button" disabled={change.busy} className="review-action review-action-edit" onClick={() => { setText(mine.text); setRating(String(mine.rating)); setEditing(true); }}><ReviewActionIcon />ویرایش نظر</button><button type="button" disabled={change.busy} className="review-action review-action-delete" onClick={() => change.run(async () => { await request("delete", `/reviews/${mine.id}/`); setNotice("نظر حذف شد."); update(); })}><ReviewActionIcon remove />حذف نظر</button></div></article>}
      {!own.loading && !own.error && (!mine || editing) && <form onSubmit={event => { event.preventDefault(); change.run(async () => {
        await request(mine ? "patch" : "post", mine ? `/reviews/${mine.id}/` : "/reviews/", { movie: movie.id, rating: Number(rating), text });
        setEditing(false); setText(""); setNotice("نظر ذخیره شد و پس از تأیید مدیر منتشر می‌شود."); update();
      }); }}><label>امتیاز شما<select value={rating} onChange={event => setRating(event.target.value)}>{[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value.toLocaleString("fa-IR")} از ۵</option>)}</select></label><label>تجربه تماشای شما<textarea required maxLength={2000} rows={4} value={text} onChange={event => setText(event.target.value)} /></label><p className="muted">هر حساب یک نظر برای هر فیلم دارد. ویرایش نیاز به تأیید دوباره دارد.</p><button disabled={change.busy} className="cinema-button button-primary">{change.busy ? "در حال ذخیره…" : "ثبت نظر"}</button>{editing && <button type="button" className="text-button" onClick={() => setEditing(false)}>انصراف</button>}</form>}
    </div> : <p><Link to="/login">وارد حساب شو</Link> تا امتیاز و نظرت را ثبت کنی.</p>}
    {reviews.loading && <p role="status">دریافت نظرها…</p>}
    {reviews.error && <p role="alert">{reviews.error}<button onClick={reviews.refetch}>تلاش دوباره</button></p>}
    {!reviews.loading && !reviews.error && !reviews.data?.length && <p className="muted">اولین نظر منتشرشده می‌تواند نظر تو باشد.</p>}
    <div className="review-list">{reviews.data?.map(review => <article key={review.id}><header><strong>{review.author}</strong><span>{Number(review.rating).toLocaleString("fa-IR")} از ۵</span><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString("fa-IR")}</time></header><p className="review-text">{review.text}</p></article>)}</div>
  </section>;
}

function ReviewActionIcon({ remove = false }) {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{remove ? <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" /></> : <><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15Z" /></>}</svg>;
}
