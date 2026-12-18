export const screeningLabels = {
  unspecified: "وضعیت اکران مشخص نشده",
  coming_soon: "به‌زودی",
  now_showing: "در حال اکران",
  ended: "پایان اکران",
};

export function youtubeEmbedUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    let id;
    if (url.hostname === "youtu.be") id = url.pathname.slice(1);
    else if (["youtube.com", "www.youtube.com"].includes(url.hostname) && url.pathname === "/watch") id = url.searchParams.get("v");
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "")) return null;
    return `https://www.youtube-nocookie.com/embed/${id}`;
  } catch { return null; }
}
