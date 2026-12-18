import { useState } from "react";

export default function FilmPoster({ movie, eager = false, className = "" }) {
  const [failedSource, setFailedSource] = useState(null);
  if (!movie.poster || movie.poster === failedSource) {
    return <div className={`film-poster poster-empty ${className}`} role="img" aria-label={movie.title}>
      <span>Ticketino</span><strong>{movie.title}</strong>
    </div>;
  }
  return <img className={`film-poster ${className}`} src={movie.poster} alt={movie.title}
    loading={eager ? "eager" : "lazy"} onError={() => setFailedSource(movie.poster)} />;
}
