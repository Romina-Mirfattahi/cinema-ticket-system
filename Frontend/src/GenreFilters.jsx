import { useId, useState } from "react";

export default function GenreFilters({ genres, selected, onSelect }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const visible = expanded ? genres : genres.filter((genre, index) => index < 7 || genre === selected);
  const hidden = genres.length - visible.length;
  return <div className="genre-filters" aria-label="فیلتر ژانر">
    <div id={id} className="genre-options">
      <button type="button" className={`genre-chip${selected === "" ? " selected" : ""}`} aria-pressed={selected === ""} onClick={() => onSelect("")}>همه ژانرها</button>
      {visible.map(genre => <button type="button" key={genre} className={`genre-chip${selected === genre ? " selected" : ""}`} aria-pressed={selected === genre} onClick={() => onSelect(genre)}>{genre}</button>)}
    </div>
    {(expanded || hidden > 0) && <button type="button" className="genre-chip genre-toggle" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? "ژانرهای کمتر −" : `ژانرهای بیشتر (${hidden.toLocaleString("fa-IR")}) +`}</button>}
  </div>;
}
