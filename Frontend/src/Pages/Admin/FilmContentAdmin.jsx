import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import useApi, { useMutation, usePage, useResource } from "../../hooks/useApi";
import AdminIcon from "./AdminIcon";

const statuses = { pending: "در انتظار بررسی", published: "منتشرشده", rejected: "ردشده" };

export default function FilmContentAdmin() {
  const { request } = useApi();
  const change = useMutation();
  const films = useResource("/movies/", { all: true });
  const [movie, setMovie] = useState("");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "reviews" ? "reviews" : "gallery";
  const setTab = value => setParams(value === "reviews" ? { tab: value } : {});
  const [status, setStatus] = useState("pending");
  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [position, setPosition] = useState("0");
  const images = useResource(movie ? `/movie-images/?movie=${movie}` : null, { all: true });
  const reviews = usePage(`/reviews/?status=${status}${movie ? `&movie=${movie}` : ""}`);
  const selectedFilm = films.data?.find(film => String(film.id) === movie);
  return <section className="admin-content-page">
    <div className="admin-page-heading"><div><h1>محتوا و نظرها</h1><p>گالری فیلم‌ها و انتشار نظر تماشاگران را مدیریت کن.</p></div><Link className="admin-outline-action" to="/admin/movies"><AdminIcon name="film" />ویرایش اطلاعات فیلم‌ها</Link></div>
    <div className="admin-panel admin-content-toolbar"><label className="admin-field"><span>انتخاب فیلم</span><select disabled={change.busy} value={movie} onChange={event => { setMovie(event.target.value); setFile(null); setCaption(""); setPosition("0"); reviews.setPage(1); }}><option value="">همه فیلم‌ها</option>{films.data?.map(film => <option key={film.id} value={film.id}>{film.title}</option>)}</select></label><div className="admin-content-summary"><span className="admin-content-symbol"><AdminIcon name="film" size={24} /></span><div><strong>{selectedFilm?.title || "کتابخانه محتوای Ticketino"}</strong><p>{selectedFilm ? selectedFilm.director || "اطلاعات تکمیلی در بخش فیلم‌ها" : "برای مدیریت گالری یک فیلم انتخاب کن؛ نظرها به‌صورت کلی هم در دسترس‌اند."}</p></div></div></div>
    {films.loading && <p className="admin-inline-state" role="status">دریافت فیلم‌ها…</p>}
    {films.error && <p className="admin-error" role="alert">{films.error}<button onClick={films.refetch}>تلاش دوباره</button></p>}
    {change.error && <p className="admin-error" role="alert">{change.error}</p>}
    <nav className="admin-content-tabs" aria-label="بخش‌های محتوا"><button aria-current={tab === "gallery" ? "page" : undefined} onClick={() => setTab("gallery")}><AdminIcon name="film" />گالری تصاویر</button><button aria-current={tab === "reviews" ? "page" : undefined} onClick={() => setTab("reviews")}><AdminIcon name="message" />بررسی نظرها</button></nav>
    {tab === "gallery" && (!movie ? <div className="admin-panel admin-content-empty"><AdminIcon name="film" size={38} /><h2>گالری کدام فیلم را آماده کنیم؟</h2><p>فیلم را از فهرست بالا انتخاب کن تا تصاویرش را ببینی یا تصویر جدید اضافه کنی.</p></div> : <div className="admin-gallery-layout">
      <section className="admin-panel"><header className="admin-panel-header"><div><h2>افزودن تصویر</h2><p>حداکثر حجم هر تصویر ۵ مگابایت</p></div><AdminIcon name="plus" /></header>
        <form key={movie} className="admin-upload-form" onSubmit={event => { event.preventDefault(); const form = event.currentTarget; change.run(async () => {
          const data = new FormData(); data.append("movie", movie); data.append("image", file); data.append("caption", caption); data.append("position", position);
          await request("post", "/movie-images/", data); images.refetch(); setFile(null); setCaption(""); setPosition("0"); form.reset();
        }); }}>
          <label className="admin-upload-drop"><AdminIcon name="plus" size={28} /><strong>تصویر فیلم را انتخاب کن</strong><span>فایل تصویری از دستگاه شما</span><input aria-label="انتخاب تصویر گالری" type="file" accept="image/*" required disabled={change.busy} onChange={event => setFile(event.target.files[0] || null)} /></label>
          <label className="admin-field"><span>شرح تصویر</span><input maxLength={255} value={caption} disabled={change.busy} placeholder="توضیح کوتاه برای این تصویر" onChange={event => setCaption(event.target.value)} /></label>
          <label className="admin-field"><span>ترتیب نمایش</span><input type="number" min="0" required value={position} disabled={change.busy} onChange={event => setPosition(event.target.value)} /></label>
          <button className="admin-primary-action" disabled={change.busy || !file}><AdminIcon name="plus" />{change.busy ? "در حال ثبت…" : "افزودن به گالری"}</button>
        </form>
      </section>
      <section className="admin-panel"><header className="admin-panel-header"><div><h2>تصاویر گالری</h2><p>{selectedFilm?.title}</p></div><span className="admin-count-badge">{images.data ? images.data.length.toLocaleString("fa-IR") + " تصویر" : "…"}</span></header>
        {images.loading && <p role="status" className="admin-inline-state">دریافت تصاویر…</p>}
        {images.error && <p role="alert" className="admin-error">{images.error}<button onClick={images.refetch}>تلاش دوباره</button></p>}
        {!images.loading && !images.error && !images.data?.length && <div className="admin-content-empty"><AdminIcon name="film" size={32} /><h3>گالری هنوز خالی است</h3><p>اولین تصویر را از فرم کنار اضافه کن.</p></div>}
        <div className="admin-gallery-grid">{images.data?.map(image => <figure key={image.id}><a href={image.image} target="_blank" rel="noreferrer"><img src={image.image} alt={image.caption || "تصویر فیلم"} loading="lazy" /></a><figcaption><strong>{image.caption || "بدون شرح"}</strong><div><span>ترتیب {image.position.toLocaleString("fa-IR")}</span><button className="admin-danger-text" disabled={change.busy} onClick={() => { if (confirm("تصویر از گالری حذف شود؟")) change.run(async () => { await request("delete", `/movie-images/${image.id}/`); images.refetch(); }); }}>حذف تصویر</button></div></figcaption></figure>)}</div>
      </section>
    </div>)}
    {tab === "reviews" && <section className="admin-panel"><header className="admin-panel-header admin-reviews-heading"><div><h2>نظر تماشاگرها</h2><p>{reviews.count.toLocaleString("fa-IR")} نظر با وضعیت انتخاب‌شده</p></div><label className="admin-field"><span className="sr-only">وضعیت انتشار</span><select value={status} disabled={change.busy} onChange={event => { setStatus(event.target.value); reviews.setPage(1); }}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></header>
      {reviews.loading && <p role="status" className="admin-inline-state">دریافت نظرها…</p>}
      {reviews.error && <p role="alert" className="admin-error">{reviews.error}<button onClick={reviews.refetch}>تلاش دوباره</button></p>}
      {!reviews.loading && !reviews.error && !reviews.rows.length && <div className="admin-content-empty"><AdminIcon name="message" size={34} /><h3>نظری برای بررسی نیست</h3><p>فیلم یا وضعیت انتشار را تغییر بده.</p></div>}
      <div className="admin-review-cards">{reviews.rows.map(review => <article key={review.id} className="admin-review-card"><header><div className="admin-review-author"><span className="admin-avatar" aria-hidden="true">{review.author.slice(0, 1)}</span><div><strong>{review.author}</strong><p>{review.movie_title}</p></div></div><span className="admin-review-rating">★ {review.rating.toLocaleString("fa-IR")} <small>از ۵</small></span></header><p className="admin-review-body">{review.text}</p><footer><div><span className="admin-count-badge">{statuses[review.status]}</span><time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" })}</time></div><div className="admin-review-actions">{[["published", "تأیید انتشار"], ["rejected", "رد انتشار"]].filter(([value]) => value !== review.status).map(([value, label]) => <button key={value} disabled={change.busy} className={value === "published" ? "admin-primary-action" : "admin-outline-action"} onClick={() => change.run(async () => { await request("post", `/reviews/${review.id}/moderate/`, { status: value }); reviews.setPage(1); reviews.refetch(); })}>{label}</button>)}</div></footer></article>)}</div>
      <nav className="admin-pagination" aria-label="صفحه‌بندی نظرها"><span>{reviews.count.toLocaleString("fa-IR")} نظر</span><div><button disabled={!reviews.hasPrev || change.busy} onClick={() => reviews.setPage(reviews.page - 1)}>قبلی</button><span>{reviews.page.toLocaleString("fa-IR")} از {reviews.totalPages.toLocaleString("fa-IR")}</span><button disabled={!reviews.hasNext || change.busy} onClick={() => reviews.setPage(reviews.page + 1)}>بعدی</button></div></nav>
    </section>}
  </section>;
}
