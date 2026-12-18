import { useState } from "react";
import useApi, { usePage, useMutation, useResource } from "../../hooks/useApi";

const emptyForm = { name: "", location: "", city: "", province: "" };

export default function CinemaAdmin() {
  const { request } = useApi();
  const list = usePage("/cinemas/");
  const places = useResource("/locations/", { guest: true });
  const { rows: cinemas, page, setPage, count, pageSize, totalPages, hasNext, hasPrev } = list;
  const change = useMutation();
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);

  // pagination

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const openCreate = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (c) => {
    setForm({ name: c.name ?? "", location: c.location ?? "", city: c.city ?? "", province: c.province ?? "" });
    setEditingId(c.id);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async () => {
    const method = editingId ? "PUT" : "POST";
    const endpoint = editingId ? `/cinemas/${editingId}/` : "/cinemas/";
    await request(method, endpoint, form);
    closeModal();
    list.refetch();
  };

  const handleDelete = async (id) => {
    if (!confirm("حذف شود؟")) return;
    await request("DELETE", `/cinemas/${id}/`);
    if (cinemas.length === 1 && page > 1) {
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
        <h2 className="text-2xl font-bold">مدیریت سینماها</h2>
        <button
          onClick={openCreate}
          className="theme-primary text-content px-4 py-2 rounded-lg transition-colors"
        >
          + افزودن سینما
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-outline bg-surface/60 shadow-lg">
        <table className="w-full text-right">
          <thead>
            <tr className="bg-surface text-muted text-sm">
              <th className="p-4 font-semibold text-center">نام</th>
              <th className="p-4 font-semibold text-center">شهر</th>
              <th className="p-4 font-semibold text-center">آدرس</th>
              <th className="p-4 font-semibold text-center" style={{ paddingRight: "75px" }}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {cinemas.map((c) => (
              <tr
                key={c.id}
                className="border-t border-outline hover:bg-primary-container/40 transition-colors"
              >
                <td className="p-4 font-medium">{c.name}</td>
                <td className="p-4 text-muted">{c.city || "-"}</td>
                <td className="p-4 text-muted">{c.location || "-"}</td>
                <td className="p-4">
                  <div className="flex gap-2 text-center">
                    <button
                      onClick={() => openEdit(c)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      ویرایش
                    </button>
                    <button
                      disabled={change.busy} onClick={() => change.run(() => handleDelete(c.id))}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {cinemas.length === 0 && (
              <tr>
                <td colSpan="4" className="p-8 text-center text-muted">
                  سینمایی ثبت نشده است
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
                {editingId ? "ویرایش سینما" : "افزودن سینمای جدید"}
              </h3>
              <button
                onClick={closeModal}
                className="text-muted hover:text-content text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={event => { event.preventDefault(); change.run(handleSubmit); }} className="p-5 grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">نام سینما</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <label className="flex flex-col gap-1 text-sm text-muted">استان<select required value={form.province} disabled={change.busy || places.loading} onChange={event => setForm({ ...form, province: event.target.value, city: "" })} className="p-2.5 rounded-lg bg-primary-container text-content"><option value="">انتخاب استان</option>{Object.keys(places.data || {}).map(value => <option key={value}>{value}</option>)}</select></label>
              <label className="flex flex-col gap-1 text-sm text-muted">شهر<select required name="city" value={form.city} disabled={change.busy || !form.province} onChange={handleChange} className="p-2.5 rounded-lg bg-primary-container text-content"><option value="">انتخاب شهر</option>{places.data?.[form.province]?.map(value => <option key={value}>{value}</option>)}</select></label>
              {places.error && <p role="alert">{places.error}<button type="button" onClick={places.refetch}>تلاش دوباره</button></p>}

              <div className="flex flex-col gap-1 md:col-span-2">
                <label className="text-sm text-muted">آدرس / موقعیت</label>
                <textarea
                  name="location"
                  value={form.location}
                  onChange={handleChange}
                  rows="3"
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none resize-none"
                  required
                />
              </div>

              <div className="flex gap-3 md:col-span-2 pt-2">
                <button
                  type="submit" disabled={change.busy}
                  className="flex-1 theme-primary p-2.5 rounded-lg transition-colors font-medium"
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن سینما"}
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
