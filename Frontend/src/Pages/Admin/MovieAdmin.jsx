import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import useApi, { usePage, useMutation } from "../../hooks/useApi";
import { screeningLabels } from "../../lib/filmContent";

const extraFields = { director: "کارگردان", cast: "بازیگران", country: "کشور", language: "زبان", trailer_url: "لینک HTTPS تریلر، فایل مستقیم یا YouTube" };

const emptyForm = {
  director: "", cast: "", country: "", language: "", trailer_url: "", age_rating: "", screening_status: "unspecified",
  title: "",
  description: "",
  duration: "",
  genre: "",
  release_date: "",
  poster: "",
};

export default function MovieAdmin() {
  const [params] = useSearchParams();
  const search = params.get("search") || "";
  return <MovieManager key={search} search={search} />;
}

function MovieManager({ search }) {
  const { request } = useApi();
  const list = usePage(`/movies/?search=${encodeURIComponent(search)}`);
  const { rows: movies, page, setPage, count, pageSize, totalPages, hasNext, hasPrev } = list;
  const change = useMutation();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [posterFile, setPosterFile] = useState(null);
  const [posterPreview, setPosterPreview] = useState("");


  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPosterFile(file);
    setPosterPreview(URL.createObjectURL(file));
  };

  const openCreate = () => {
    setForm(emptyForm);
    setEditingId(null);
    setPosterFile(null);
    setPosterPreview("");
    setShowModal(true);
  };

  const openEdit = (m) => {
    setForm({
      ...Object.fromEntries([...Object.keys(extraFields), "age_rating", "screening_status"].map(key => [key, m[key] ?? emptyForm[key]])),
      title: m.title ?? "",
      description: m.description ?? "",
      duration: m.duration ?? "",
      genre: m.genre ?? "",
      release_date: m.release_date ?? "",
      poster: "",
    });
    setEditingId(m.id);
    setPosterFile(null);
    setPosterPreview(m.poster || "");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
    setPosterFile(null);
    setPosterPreview("");
  };

  const handleSubmit = async () => {
    const method = editingId ? "put" : "post";
    const url = editingId ? `/movies/${editingId}/` : "/movies/";

    const data = new FormData();
    [...Object.keys(extraFields), "age_rating", "screening_status"].forEach(key => data.append(key, form[key]));
    data.append("title", form.title);
    data.append("description", form.description);
    data.append("duration", form.duration);
    data.append("genre", form.genre);
    data.append("release_date", form.release_date);
    if (posterFile) data.append("poster", posterFile);

    await request(method, url, data);

    closeModal();
    list.refetch();
  };

  const handleDelete = async (id) => {
    if (!confirm("حذف شود؟")) return;
    await request("delete", `/movies/${id}/`);
    if (movies.length === 1 && page > 1) {
      setPage(page - 1);
    } else {
      list.refetch();
    }
  };

  if (list.error) return <p role="alert">{list.error} <button onClick={list.refetch}>تلاش دوباره</button></p>;
  if (list.loading) return <p>در حال دریافت اطلاعات…</p>;
  const message = change.error;

  return (
    <div style={{ color: "var(--theme-text)" }}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">مدیریت فیلم‌ها</h2>
        <button
          onClick={openCreate}
          className="theme-primary text-content px-4 py-2 rounded-lg transition-colors"
        >
          + افزودن فیلم
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-outline bg-surface/60 shadow-lg">
        <table className="w-full admin-movie-table">
          <colgroup><col className="movie-column-poster" /><col className="movie-column-title" /><col className="movie-column-genre" /><col className="movie-column-duration" /><col className="movie-column-actions" /></colgroup>
          <thead>
            <tr className="bg-surface text-muted text-sm">
              <th scope="col" className="p-4 font-semibold text-center">پوستر</th>
              <th scope="col" className="p-4 font-semibold text-center">عنوان</th>
              <th scope="col" className="p-4 font-semibold text-center">ژانر</th>
              <th scope="col" className="p-4 font-semibold text-center">مدت زمان</th>
              <th scope="col" className="p-4 font-semibold text-center">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {movies.map((m) => (
              <tr
                key={m.id}
                className="border-t border-outline hover:bg-primary-container/40 transition-colors"
              >
                <td className="p-3">
                  {m.poster ? (
                    <img
                      src={m.poster}
                      alt={m.title}
                      className="w-12 h-16 object-cover rounded-md admin-movie-poster"
                    />
                  ) : (
                    <div className="w-12 h-16 bg-primary-container rounded-md admin-movie-poster" />
                  )}
                </td>
                <td className="p-4 font-medium"><bdi>{m.title}</bdi></td>
                <td className="p-4 text-muted">{m.genre || "-"}</td>
                <td className="p-4 text-muted">
                  {m.duration ? `${m.duration} دقیقه` : "-"}
                </td>
                <td className="p-4">
                  <div className="flex gap-2 text-center admin-movie-actions">
                    <button
                      onClick={() => openEdit(m)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      ویرایش
                    </button>
                    <button
                      disabled={change.busy} onClick={() => change.run(() => handleDelete(m.id))}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {movies.length === 0 && (
              <tr>
                <td colSpan="5" className="p-8 text-center text-muted">
                  فیلمی ثبت نشده است
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {count > pageSize && (
        <div className="flex items-center justify-center gap-3 mt-5">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={!hasPrev}
            className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            قبلی
          </button>
          <span className="text-muted text-sm">
            صفحه {page} از {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={!hasNext}
            className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            بعدی
          </button>
        </div>
      )}

      {message && <p role="alert" className="fixed bottom-4 inset-x-4 z-[100] rounded bg-surface p-3 text-content">{message}</p>}
      {showModal && (
        <div
          className="fixed inset-0 bg-scrim/60 flex items-center justify-center z-50 p-4"
          onClick={closeModal}
        >
          <div
            className="bg-surface rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-outline">
              <h3 className="text-xl font-bold">
                {editingId ? "ویرایش فیلم" : "افزودن فیلم جدید"}
              </h3>
              <button
                onClick={closeModal}
                className="text-muted hover:text-content text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={event => { event.preventDefault(); change.run(handleSubmit); }}
              className="p-5 grid gap-4 md:grid-cols-2"
            >
              {Object.entries(extraFields).map(([name, label]) => <label key={name} className="flex flex-col gap-1 text-sm text-muted">{label}<input className="p-2.5 rounded-lg bg-primary-container text-content" name={name} type={name === "trailer_url" ? "url" : "text"} maxLength={name === "cast" ? 2000 : name === "country" || name === "language" ? 100 : name === "trailer_url" ? 200 : 255} value={form[name]} onChange={handleChange} /></label>)}
              <label className="flex flex-col gap-1">وضعیت اکران<select className="p-2.5 rounded-lg bg-primary-container" name="screening_status" value={form.screening_status} onChange={handleChange}>{Object.entries(screeningLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label className="flex flex-col gap-1">رده سنی<select className="p-2.5 rounded-lg bg-primary-container" name="age_rating" value={form.age_rating} onChange={handleChange}><option value="">مشخص نشده</option><option value="all">همه سنین</option>{[6, 12, 16, 18].map(value => <option key={value} value={value}>+{value}</option>)}</select></label>
              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">عنوان</label>
                <input
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">ژانر</label>
                <input
                  name="genre"
                  value={form.genre}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">مدت (دقیقه)</label>
                <input
                  name="duration"
                  type="number"
                  value={form.duration}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">تاریخ اکران</label>
                <input
                  name="release_date"
                  type="date"
                  value={form.release_date}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1 md:col-span-2">
                <label className="text-sm text-muted">توضیحات</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  rows="3"
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none resize-none"
                />
              </div>

              <div className="flex flex-col gap-2 md:col-span-2">
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-start">
                    <label className="text-sm text-muted mb-2">
                      پوستر فیلم
                    </label>

                    {posterPreview ? (
                      <img
                        src={posterPreview}
                        alt="preview"
                        className="w-20 h-28 object-cover rounded-lg border border-outline"
                      />
                    ) : (
                      <div className="w-20 h-28 bg-primary-container rounded-lg flex items-center justify-center text-muted text-xs">
                        بدون عکس
                      </div>
                    )}
                  </div>

                  <label className="cursor-pointer bg-primary-container hover:bg-primary-container px-4 py-2 rounded-lg text-sm transition-colors self-center mt-6">
                    انتخاب عکس
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="flex gap-3 md:col-span-2 pt-2">
                <button
                  type="submit" disabled={change.busy}
                  className="flex-1 theme-primary p-2.5 rounded-lg transition-colors font-medium"
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن فیلم"}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-6 bg-primary-container hover:bg-primary-container p-2.5 rounded-lg transition-colors"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
