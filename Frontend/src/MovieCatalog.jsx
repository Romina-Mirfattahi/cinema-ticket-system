import { useState } from "react";
import { Link } from "react-router-dom";
import CinemaLayout from "./CinemaLayout";
import FilmPoster from "./FilmPoster";
import MovieCard from "./MovieCard";
import GenreFilters from "./GenreFilters";
import { useResource } from "./hooks/useApi";
import { genresOf, matchingMovies, matchingShows, priceLabel } from "./lib/discovery";
import { displayTime } from "./lib/time";
import { useCity } from "./LocationContext";
import { locationQuery } from "./lib/showtimes";
import "./Pages/Showtimes.css";

const emptyFilters = { query: "", genre: "", city: "", cinema: "", date: "", price: "", onlyAvailable: false };

export default function MovieCatalog({ genre = "" }) {
  const location = useCity();
  const films = useResource("/movies/", { guest: true, all: true });
  const sessions = useResource(location.ready && !location.required ? `/showtimes/?upcoming=1${locationQuery(location)}` : null, { guest: true, all: true });
  const [filters, setFilters] = useState({ ...emptyFilters, genre });
  const [sort, setSort] = useState("newest");
  const movies = films.data || [];
  const shows = sessions.data || [];
  const cinemas = [...new Map(shows.map(s => [s.cinema_id, s])).values()];
  const activeFilters = { ...filters, cinema: cinemas.some(s => String(s.cinema_id) === filters.cinema) ? filters.cinema : "" };
  const selectedShows = matchingShows(shows, { ...activeFilters, province: location.province, city: location.city });
  const filtered = matchingMovies(movies, selectedShows, activeFilters);
  const sorted = sort === "title" ? [...filtered].sort((a, b) => a.title.localeCompare(b.title, "fa")) : filtered;
  const genres = [...new Set(movies.flatMap(movie => genresOf(movie.genre)))];
  const featured = movies.find(m => shows.some(s => s.movie === m.id)) || movies[0];
  const featuredShows = featured ? shows.filter(s => s.movie === featured.id) : [];
  const error = films.error || sessions.error;
  const loading = films.loading || sessions.loading || !location.ready;
  function change(event) {
    const { name, value, checked, type } = event.target;
    setFilters(current => ({ ...current, [name]: type === "checkbox" ? checked : value,
      ...(name === "city" ? { cinema: "" } : {}) }));
  }
  function retry() { films.refetch(); sessions.refetch(); }

  return <CinemaLayout>
    {loading && <div className="cinema-notice" role="status">در حال آماده‌کردن فیلم‌ها و سانس‌ها…</div>}
    {error && <div className="cinema-notice notice-error" role="alert">{error}<button className="cinema-button button-outline" onClick={retry}>تلاش دوباره</button></div>}
    {!loading && !error && featured && !genre && <section className="film-hero">
      <FilmPoster movie={featured} eager className="hero-image" />
      <div className="hero-copy">
        <p className="eyebrow">{featuredShows.length ? "روی پرده، منتظر تو" : "از میان فیلم‌ها انتخاب کن"}</p>
        <h1>{featured.title}</h1>
        <div className="film-facts"><span>{featured.genre}</span><span>{featured.duration.toLocaleString("fa-IR")} دقیقه</span></div>
        <p className="hero-description">{featured.description}</p>
        {featuredShows.length > 0 && <p className="hero-session">نزدیک‌ترین سانس · {displayTime(featuredShows[0].start_time)}</p>}
        <div className="hero-actions"><Link className="cinema-button button-primary" to={`/movie/${featured.id}`}>{featuredShows.length ? "انتخاب سانس و خرید بلیط" : "درباره فیلم"} <span aria-hidden="true">←</span></Link><a className="text-button" href="#discover">دیدن همه فیلم‌ها</a></div>
        {featuredShows.length > 0 && <p className="hero-price">بلیط از {priceLabel(Math.min(...featuredShows.map(s => Number(s.price))))}</p>}
      </div>
    </section>}

    <section id="discover" className="discovery">
      <div className="catalog-controls">
        <label className="search-field"><span>جست‌وجوی فیلم</span><input type="search" name="query" value={filters.query} onChange={change} placeholder="نام فیلم یا ژانر را بنویس…" /></label>
        <div className="catalog-city-picker"><span>شهر انتخاب‌شده</span><button type="button" className="catalog-city-button" onClick={location.open}>{location.city || "انتخاب شهر"}<span aria-hidden="true">⌖</span></button></div>
        <label><span>سینما</span><select name="cinema" value={activeFilters.cinema} onChange={change}><option value="">همه سینماها</option>{cinemas.map(s => <option key={s.cinema_id} value={s.cinema_id}>{s.cinema_name}</option>)}</select></label>
        <label><span>روز نمایش</span><input type="date" name="date" value={filters.date} onChange={change} /></label>
        <label><span>حداکثر قیمت (تومان)</span><input name="price" type="number" min="0" value={filters.price} onChange={change} placeholder="بدون محدودیت" /></label>
      </div>
      <div className="section-heading"><div><h2>{genre ? `فیلم‌های ${genre}` : "فیلم‌ها و سانس‌ها"}</h2></div><span className="results-count" aria-live="polite">{!loading && !error && `${sorted.length.toLocaleString("fa-IR")} فیلم`}</span></div>
      <GenreFilters genres={genres} selected={filters.genre} onSelect={value => setFilters(f => ({ ...f, genre: value }))} />
      <div className="catalog-toolbar">
        <label className="checkbox-field"><input type="checkbox" name="onlyAvailable" checked={filters.onlyAvailable} onChange={change} />فقط فیلم‌های دارای سانس</label>
        <div><button className="text-button" onClick={() => setFilters({ ...emptyFilters })}>پاک‌کردن فیلترها</button><label className="sort-field"><span className="sr-only">مرتب‌سازی</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">تازه‌ترین‌ها</option><option value="title">نام فیلم</option></select></label></div>
      </div>
      {!loading && !error && (sorted.length ? <div className="film-grid">{sorted.map(movie => <MovieCard key={movie.id} movie={movie} shows={selectedShows.filter(s => s.movie === movie.id)} />)}</div> : <div className="cinema-notice"><h3>فیلمی با این انتخاب پیدا نشد</h3><p>شهر، روز یا ژانر را تغییر بده.</p><button className="cinema-button button-outline" onClick={() => setFilters({ ...emptyFilters })}>نمایش همه فیلم‌ها</button></div>)}
    </section>
  </CinemaLayout>;
}
