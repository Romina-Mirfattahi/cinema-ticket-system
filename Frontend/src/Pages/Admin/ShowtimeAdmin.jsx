import { displayTime, tehranInput, fromTehran } from "../../lib/time";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import useApi, { usePage, useMutation, useResource } from "../../hooks/useApi";

const emptyForm = {
  movie: "",
  cinema: "",
  hall: "",
  start_time: "",
  end_time: "",
  price: "",
};

export default function ShowtimeAdmin() {
  const { request } = useApi();
  const [params, setParams] = useSearchParams();

  const list = usePage("/showtimes/");
  const { rows: showtimes, page, setPage, count, pageSize, totalPages, hasNext, hasPrev } = list;
  const change = useMutation();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(() => params.get("create") === "1");


  const movieList = useResource("/movies/", { all: true });
  const cinemaList = useResource("/cinemas/all-for-select/");
  const hallList = useResource(form.cinema ? `/halls/all-for-select/?cinema=${form.cinema}` : null);
  const movies = movieList.data || [];
  const cinemas = cinemaList.data || [];
  const halls = hallList.data || [];

  const handleChange = async (e) => {
    const { name, value } = e.target;

    if (name === "cinema") {
      setForm((prev) => ({ ...prev, cinema: value, hall: "" }));

      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const openCreate = () => {
    setForm(emptyForm);

    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (s) => {
    const cinemaId = String(s.cinema_id);
    setForm({
      movie: s.movie != null ? String(s.movie) : "",
      cinema: cinemaId,
      hall: s.hall != null ? String(s.hall) : "",
      start_time: s.start_time ? tehranInput(s.start_time) : "",
      end_time: s.end_time ? tehranInput(s.end_time) : "",
      price: s.price != null ? String(s.price) : "",
    });

    setEditingId(s.id);
    setShowModal(true);
  };

  const closeModal = () => {
    if (params.has("create")) {
      const next = new URLSearchParams(params);
      next.delete("create");
      setParams(next, { replace: true });
    }
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);

  };

  const handleSubmit = async () => {

    const payload = {
      movie: parseInt(form.movie, 10),
      hall: parseInt(form.hall, 10),
      start_time: fromTehran(form.start_time),
      end_time: fromTehran(form.end_time),
      price: form.price,
    };

    const method = editingId ? "PUT" : "POST";
    const endpoint = editingId ? `/showtimes/${editingId}/` : "/showtimes/";

    await request(method, endpoint, payload);
    closeModal();
    list.refetch();
  };

  const handleDelete = async (id) => {
    if (!confirm("حذف این سانس؟")) return;
    await request("DELETE", `/showtimes/${id}/`);
    if (showtimes.length === 1 && page > 1) {
      setPage((p) => p - 1);
    } else {
      list.refetch();
    }
  };

  const movieTitle = (s) =>
    s.movie_title || movies.find((m) => m.id === s.movie)?.title || "—";

  const hallName = (s) =>
    s.hall_name || halls.find((h) => h.id === s.hall)?.name || `سالن #${s.hall}`;

  if (list.error) return <p role="alert">{list.error} <button onClick={list.refetch}>تلاش دوباره</button></p>;
  if (list.loading) return <p>در حال دریافت اطلاعات…</p>;
  const message = change.error || cinemaList.error || movieList.error || hallList.error;

  return (
    <div dir="rtl" style={{ color: "var(--theme-text)" }}>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">مدیریت سانس‌ها</h2>
        <button
          onClick={openCreate}
          className="theme-primary text-content px-4 py-2 rounded-lg transition-colors"
        >
          + افزودن سانس
        </button>
      </div>

      {/* جدول */}
      <div className="overflow-x-auto rounded-xl border border-outline bg-surface/60 shadow-lg">
        <table className="w-full text-right">
          <thead>
            <tr className="bg-surface text-muted text-sm">
              <th className="p-4 font-semibold text-center">فیلم</th>
              <th className="p-4 font-semibold text-center">سالن</th>
              <th className="p-4 font-semibold text-center">زمان شروع</th>
              <th className="p-4 font-semibold text-center">قیمت</th>
              <th className="p-4 font-semibold text-center">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {showtimes.map((s) => (
              <tr
                key={s.id}
                className="border-t border-outline hover:bg-primary-container/40 transition-colors"
              >
                <td className="p-4 font-medium text-center">{movieTitle(s)}</td>
                <td className="p-4 text-muted text-center">{hallName(s)}</td>
                <td className="p-4 text-muted text-center">
                  {s.start_time
                    ? displayTime(s.start_time)
                    : "—"}
                </td>
                <td className="p-4 text-muted text-center">
                  {Number(s.price).toLocaleString()}
                </td>
                <td className="p-4 text-center">
                  <div className="flex gap-2 justify-center">
                    <button
                      onClick={() => openEdit(s)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      ویرایش
                    </button>
                    <button
                      disabled={change.busy} onClick={() => change.run(() => handleDelete(s.id))}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {showtimes.length === 0 && (
              <tr>
                <td colSpan="5" className="p-8 text-center text-muted">
                  سانسی ثبت نشده است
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
                {editingId ? "ویرایش سانس" : "افزودن سانس جدید"}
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
              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">فیلم</label>
                <select
                  name="movie"
                  value={form.movie}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                >
                  <option value="">انتخاب فیلم</option>
                  {movies.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">سینما</label>
                <select
                  name="cinema"
                  value={form.cinema}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                >
                  <option value="">انتخاب سینما</option>
                  {cinemas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">سالن</label>
                <select
                  name="hall"
                  value={form.hall}
                  onChange={handleChange}
                  disabled={!form.cinema}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none disabled:opacity-50"
                  required
                >
                  <option value="">
                    {form.cinema ? "انتخاب سالن" : "ابتدا سینما را انتخاب کنید"}
                  </option>
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">شروع به وقت تهران</label>
                <input
                  name="start_time"
                  type="datetime-local" step="1"
                  value={form.start_time}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">پایان به وقت تهران</label>
                <input
                  name="end_time"
                  type="datetime-local" step="1"
                  value={form.end_time}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">قیمت (تومان)</label>
                <input
                  name="price"
                  type="number"
                  value={form.price}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex gap-3 md:col-span-2 pt-2">
                <button
                  type="submit" disabled={change.busy}
                  className="flex-1 theme-primary p-2.5 rounded-lg transition-colors font-medium text-content"
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن سانس"}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-6 bg-primary-container hover:bg-primary-container p-2.5 rounded-lg transition-colors text-content"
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
