import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import CinemaLayout from "../CinemaLayout";
import FilmPoster from "../FilmPoster";
import MovieCard from "../MovieCard";
import FilmCommunity from "../FilmCommunity";
import { useResource } from "../hooks/useApi";
import { genresOf, normalize, priceLabel } from "../lib/discovery";
import { useCity } from "../LocationContext";
import { locationQuery, scheduleSelection } from "../lib/showtimes";
import "./Showtimes.css";

export default function MovieDetails() {
  const { id } = useParams();
  return <FilmDetails key={id} id={id} />;
}

function FilmDetails({ id }) {
  const location = useCity();
  const film = useResource(`/movies/${id}/`, { guest: true });
  const sessions = useResource(location.ready && !location.required ? `/showtimes/?movie=${id}&upcoming=1${locationQuery(location)}` : null, { guest: true, all: true });
  const catalog = useResource("/movies/", { guest: true, all: true });
  const [day, setDay] = useState("");
  const [cinema, setCinema] = useState("");
  const { local: shows, visible, days, cinemas, selectedCinema, selectedDay } = scheduleSelection(sessions.data || [], { ...location, day, cinema });
  const groups = [...new Map(visible.map(s => [s.cinema_id, s])).values()];
  const movie = film.data;
  const error = film.error || sessions.error;
  const loading = film.loading || sessions.loading || !location.ready;
  const sameGenre = new Set(genresOf(movie?.genre).map(normalize));
  const similar = (catalog.data || []).filter(m => m.id !== movie?.id && genresOf(m.genre).some(g => sameGenre.has(normalize(g)))).slice(0, 5);
  function retry() { film.refetch(); sessions.refetch(); }

  return <CinemaLayout>
    <Link className="back-link" to="/">همه فیلم‌ها <span aria-hidden="true">←</span></Link>
    {loading && <div role="status" className="cinema-notice">در حال دریافت اطلاعات فیلم…</div>}
    {error && <div className="cinema-notice notice-error" role="alert">{error}<button onClick={retry} className="cinema-button button-outline">تلاش دوباره</button></div>}
    {!loading && !error && movie && <>
      <section className="detail-hero">
        <FilmPoster movie={movie} eager className="detail-poster" />
        <div className="detail-copy">
          <div className="film-facts">{genresOf(movie.genre).map(g => <Link key={g} to={`/genre/${encodeURIComponent(g)}`}>{g}</Link>)}</div>
          <h1>{movie.title}</h1>
          <dl className="movie-metadata">
            <div><dt>مدت فیلم</dt><dd>{movie.duration.toLocaleString("fa-IR")} دقیقه</dd></div>
            <div><dt>تاریخ انتشار</dt><dd>{new Date(movie.release_date + "T12:00:00Z").toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" })}</dd></div>
            <div><dt>رزرو بلیط</dt><dd className={shows.length ? "available-text" : ""}>{shows.length ? `${shows.length.toLocaleString("fa-IR")} سانس فعال` : "بدون سانس فعال"}</dd></div>
          </dl>
          <h2>درباره فیلم</h2><p className="film-synopsis">{movie.description}</p>
          <div className="hero-actions"><a className="cinema-button button-primary" href="#showtimes">{shows.length ? "انتخاب سانس" : "بررسی سانس‌ها"} <span aria-hidden="true">←</span></a>{shows.length > 0 && <span className="muted">از {priceLabel(Math.min(...shows.map(s => Number(s.price))))}</span>}</div>
        </div>
      </section>

      <FilmCommunity movie={movie} refresh={film.refetch} />
      <section id="showtimes" className="showtimes-section">
        <div className="section-heading"><div><p className="eyebrow">یک جای خوب برای یک فیلم خوب</p><h2>سانس‌ها و خرید بلیط</h2></div><span className="muted">ساعت‌ها به وقت تهران</span></div>
        <div className="showtime-location-bar"><button className="showtime-current-city" onClick={location.open}><span aria-hidden="true">⌖</span><span>{location.city ? `${location.province} · ${location.city}` : "انتخاب شهر"}</span><small>تغییر شهر</small></button>
          <label className="showtime-cinema-picker"><span>انتخاب سینما</span><select value={selectedCinema} onChange={e => { setCinema(e.target.value); setDay(""); }}><option value="">{location.city ? `همه سینماهای ${location.city}` : "همه سینماها"}</option>{cinemas.map(s => <option key={s.cinema_id} value={s.cinema_id}>{s.cinema_name}</option>)}</select></label>
        </div>
        {days.length > 0 && <div className="showtime-dates"><div className="showtime-dates-heading"><h3>تاریخ نمایش</h3><span>{days.length.toLocaleString("fa-IR")} روز دارای سانس</span></div><div className="day-strip" aria-label="روز نمایش">
          {days.map(date => {
            const iso = date + "T12:00:00+03:30";
            return <button key={date} className={selectedDay === date ? "day-button selected" : "day-button"} aria-pressed={selectedDay === date} onClick={() => setDay(date)}>
              <span>{new Date(iso).toLocaleDateString("fa-IR", { weekday: "long", timeZone: "Asia/Tehran" })}</span>
              <strong>{new Date(iso).toLocaleDateString("fa-IR", { month: "short", day: "numeric", timeZone: "Asia/Tehran" })}</strong>
            </button>;
          })}
        </div></div>}
        {!visible.length && <div className="cinema-notice"><h3>سانس فعالی برای این انتخاب وجود ندارد</h3><p>روز یا سینما را تغییر بده یا فیلم‌های دیگر را ببین.</p><Link className="cinema-button button-outline" to="/">دیدن فیلم‌ها</Link></div>}
        <div className="cinema-session-groups">{groups.map(group => <section key={group.cinema_id} className="cinema-session-group">
          <header><div><h3>{group.cinema_name}</h3><p>{group.city}</p></div><span className="muted">انتخاب ساعت و صندلی</span></header>
          <div className="session-grid">{visible.filter(s => s.cinema_id === group.cinema_id).map(s => <Link to={`/seats/${s.id}`} key={s.id} className="session-card">
            <div><time dateTime={s.start_time}>{new Date(s.start_time).toLocaleTimeString("fa-IR", { timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit" })}</time><span>{new Date(s.start_time).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran", month: "short", day: "numeric" })}</span></div>
            <p>{s.hall_name} · {s.remaining_seats.toLocaleString("fa-IR")} صندلی آزاد</p><strong>قیمت پایه {priceLabel(s.price)}</strong><span className="session-action">انتخاب صندلی <span aria-hidden="true">←</span></span>
          </Link>)}</div>
        </section>)}</div>
      </section>
      {catalog.error && <div className="cinema-notice" role="alert">دریافت فیلم‌های مشابه انجام نشد.<button className="text-button" onClick={catalog.refetch}>تلاش دوباره</button></div>}
      {similar.length > 0 && <section className="similar-section"><div className="section-heading"><h2>فیلم‌های پیشنهادی</h2><Link to={`/genre/${encodeURIComponent(genresOf(movie.genre)[0])}`}>دیدن این ژانر ←</Link></div><div className="film-grid">{similar.map(m => <MovieCard key={m.id} movie={m} />)}</div></section>}
    </>}
  </CinemaLayout>;
}
