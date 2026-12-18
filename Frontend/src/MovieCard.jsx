import { Link } from "react-router-dom";
import FilmPoster from "./FilmPoster";
import { genresOf, priceLabel } from "./lib/discovery";
import { screeningLabels } from "./lib/filmContent";

export default function MovieCard({ movie, shows, actions }) {
  const hasStatus = movie.screening_status && movie.screening_status !== "unspecified";
  return <article className="film-card">
    <Link className="film-card-art" to={`/movie/${movie.id}`} aria-label={`جزئیات و سانس‌های ${movie.title}`}>
      <FilmPoster movie={movie} />
      {shows?.length > 0 && <span className="poster-status">قابل رزرو</span>}
    </Link>
    <div className="film-card-info">
      <h3><Link to={`/movie/${movie.id}`}>{movie.title}</Link></h3>
      <p>{genresOf(movie.genre).slice(0, 2).join(" / ")}{movie.duration > 0 && ` · ${movie.duration.toLocaleString("fa-IR")} دقیقه`}</p>
      {(hasStatus || movie.rating_count > 0) && <div className="film-card-bottom">{hasStatus && <span>{screeningLabels[movie.screening_status]}</span>}{movie.rating_count > 0 && <span className="rating-summary" aria-label={`امتیاز ${movie.average_rating} از ۵ از ${movie.rating_count} رأی`}>★ {Number(movie.average_rating).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} · {movie.rating_count.toLocaleString("fa-IR")} رأی</span>}</div>}
      {shows && <footer className="film-card-footer"><div className="film-card-bottom">{shows.length > 0 ? <><span>از {priceLabel(Math.min(...shows.map(s => Number(s.price))))}</span><span>{shows.length.toLocaleString("fa-IR")} سانس</span></> : <span>بدون سانس فعال</span>}</div></footer>}
      {actions && <div className="film-card-actions">{actions}</div>}
    </div>
  </article>;
}
