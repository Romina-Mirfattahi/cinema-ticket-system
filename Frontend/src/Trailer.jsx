import { youtubeEmbedUrl } from "./lib/filmContent";

export default function Trailer({ movie }) {
  const embed = youtubeEmbedUrl(movie.trailer_url);
  return <div className="trailer-panel"><h3>تریلر فیلم</h3>
    {embed ? <iframe className="trailer-embed" src={embed} title={`تریلر ${movie.title}`} loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <video controls preload="none" poster={movie.poster || undefined} src={movie.trailer_url}>مرورگر شما پخش ویدیو را پشتیبانی نمی‌کند.</video>}
    <a href={movie.trailer_url} target="_blank" rel="noreferrer">مشاهده تریلر در منبع اصلی</a>
    <p className="muted">اگر پخش در دسترس نبود، لینک منبع اصلی را باز کن. تریلرهای یوتیوب به دسترسی به این سرویس نیاز دارند.</p>
  </div>;
}
