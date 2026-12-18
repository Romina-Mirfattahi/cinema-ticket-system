import { errorText } from "../../lib/apiClient";
import { useState } from "react";
import { Link } from "react-router-dom";
import useApi, { usePage, useMutation, useResource } from "../../hooks/useApi";

const emptyForm = { cinema: "", name: "", capacity: "" };
const emptySeatForm = { row: "", number: "" };

export default function HallAdmin() {
  const { request } = useApi();

  const list = usePage("/halls/");
  const { rows: halls, page, setPage, count, pageSize, totalPages, hasNext, hasPrev } = list;
  const change = useMutation();
  const cinemaList = useResource("/cinemas/all-for-select/");
  const cinemas = cinemaList.data || [];
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);


  const [showSeatModal, setShowSeatModal] = useState(false);
  const [seatHall, setSeatHall] = useState(null);
  const [seatForm, setSeatForm] = useState(emptySeatForm);
  const [editingSeatId, setEditingSeatId] = useState(null);
  const [seatError, setSeatError] = useState("");

  const seatList = usePage(seatHall ? `/seats/?hall=${seatHall.id}` : null);
  const { rows: seats, page: seatPage, setPage: setSeatPage, loading: seatLoading,
    count: seatCount, pageSize: seatPageSize, totalPages: seatTotalPages,
    hasNext: seatHasNext, hasPrev: seatHasPrev } = seatList;

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const openCreate = () => {
    setForm(emptyForm);
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (h) => {
    setForm({
      cinema: h.cinema ?? "",
      name: h.name ?? "",
      capacity: h.capacity ?? "",
    });
    setEditingId(h.id);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async () => {

    const payload = {
      cinema: parseInt(form.cinema),
      name: form.name,
      capacity: parseInt(form.capacity),
    };

    const method = editingId ? "PUT" : "POST";
    const endpoint = editingId ? `/halls/${editingId}/` : "/halls/";

    await request(method, endpoint, payload);
    closeModal();
    list.refetch();
  };

  const handleDelete = async (id) => {
    if (!confirm("حذف شود؟")) return;
    await request("DELETE", `/halls/${id}/`);

    if (halls.length === 1 && page > 1) {
      setPage((p) => p - 1);
    } else {
      list.refetch();
    }
  };

  const cinemaName = (id) => cinemas.find((c) => c.id === id)?.name || "—";

  const openSeatManager = async (hall) => {
    setSeatHall(hall);
    setShowSeatModal(true);
    setSeatForm(emptySeatForm);
    setEditingSeatId(null);
    setSeatPage(1);

  };

  const closeSeatModal = () => {
    setShowSeatModal(false);
    setSeatHall(null);
    setSeatForm(emptySeatForm);
    setEditingSeatId(null);
    setSeatError("");
    setSeatPage(1);
  };

  const handleSeatFormChange = (e) => {
    const { name, value } = e.target;
    setSeatForm((prev) => ({ ...prev, [name]: value }));
  };

  const startEditSeat = (seat) => {
    setEditingSeatId(seat.id);
    setSeatForm({
      row: seat.row ?? "",
      number: seat.number ?? "",
    });
  };

  const resetSeatForm = () => {
    setEditingSeatId(null);
    setSeatForm(emptySeatForm);
    setSeatError("");
  };

  const submitSeat = async (e) => {
    e.preventDefault();
    if (!seatHall) return;

    try {
      setSeatError("");

      const payload = {
        hall: seatHall.id,
        row: seatForm.row.trim(),
        number: parseInt(seatForm.number),
      };

      if (!payload.row || Number.isNaN(payload.number)) {
        setSeatError("ردیف و شماره صندلی الزامی است.");
        return;
      }

      if (editingSeatId) {
        await request("PUT", `/seats/${editingSeatId}/`, payload);
      } else {
        await request("POST", "/seats/", payload);
      }

      resetSeatForm();
      seatList.refetch();
    } catch (e) {
      console.error(e);
      setSeatError(errorText(e));
    }
  };

  const deleteSeat = async (seatId) => {
    if (!confirm("این صندلی حذف شود؟")) return;

    try {
      await request("DELETE", `/seats/${seatId}/`);

      if (seats.length === 1 && seatPage > 1) {
        setSeatPage((p) => p - 1);
      } else if (seatHall) {
        seatList.refetch();
      }
    } catch (e) {
      console.error(e);
      setSeatError(errorText(e));
    }
  };

  if (list.error) return <p role="alert">{list.error} <button onClick={list.refetch}>تلاش دوباره</button></p>;
  if (list.loading) return <p>در حال دریافت اطلاعات…</p>;
  const message = change.error || cinemaList.error;

  return (
    <div className="text-content text-center">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">مدیریت سالن‌ها</h2>

        <button
          onClick={openCreate}
          className="theme-primary text-content px-4 py-2 rounded-lg transition-colors"
        >
          + افزودن سالن
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-outline bg-surface/60 shadow-lg">
        <table className="w-full text-center">
          <thead>
            <tr className="bg-surface text-muted text-sm">
              <th className="p-4 font-semibold text-center">نام سالن</th>
              <th className="p-4 font-semibold text-center">سینما</th>
              <th className="p-4 font-semibold text-center">ظرفیت</th>
              <th className="p-4 font-semibold text-center">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {halls.map((h) => (
              <tr
                key={h.id}
                className="border-t border-outline hover:bg-primary-container/40 transition-colors"
              >
                <td className="p-4 font-medium text-center">{h.name}</td>
                <td className="p-4 text-muted text-center">
                  {cinemaName(h.cinema)}
                </td>
                <td className="p-4 text-muted text-center">{h.capacity}</td>
                <td className="p-4 text-center">
                  <div className="flex gap-2 flex-wrap items-center justify-center">
                    <Link className="theme-primary px-3 py-1.5 rounded-lg text-sm" to={`/admin/halls/${h.id}/layout`}>نقشه و تعرفه</Link>
                    <button
                      onClick={() => openEdit(h)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      ویرایش
                    </button>
                    <button
                      disabled={change.busy} onClick={() => change.run(() => handleDelete(h.id))}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      حذف
                    </button>
                    <button
                      onClick={() => openSeatManager(h)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      مدیریت صندلی‌ها
                    </button>
                  </div>
                </td>
              </tr>
            ))}

            {halls.length === 0 && (
              <tr>
                <td colSpan="4" className="p-8 text-center text-muted">
                  سالنی ثبت نشده است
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
            className="bg-surface rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center relative p-5 border-b border-outline">
              <h3 className="text-xl font-bold">
                {editingId ? "ویرایش سالن" : "افزودن سالن جدید"}
              </h3>
              <button
                onClick={closeModal}
                className="absolute left-5 text-muted hover:text-content text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={event => { event.preventDefault(); change.run(handleSubmit); }}
              className="p-5 grid gap-4 md:grid-cols-2"
            >
              <div className="flex flex-col gap-1 md:col-span-2 text-center">
                <label className="text-sm text-muted">سینما</label>
                <select
                  name="cinema"
                  value={form.cinema}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none text-center"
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

              <div className="flex flex-col gap-1 text-center">
                <label className="text-sm text-muted">نام سالن</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none text-center"
                  required
                />
              </div>

              <div className="flex flex-col gap-1 text-center">
                <label className="text-sm text-muted">ظرفیت</label>
                <input
                  name="capacity"
                  type="number"
                  value={form.capacity}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none text-center"
                  required
                />
              </div>

              <div className="flex gap-3 md:col-span-2 pt-2 justify-center">
                <button
                  type="submit" disabled={change.busy}
                  className="min-w-40 theme-primary p-2.5 rounded-lg transition-colors font-medium"
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن سالن"}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="min-w-32 bg-primary-container hover:bg-primary-container p-2.5 rounded-lg transition-colors"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSeatModal && seatHall && (
        <div
          className="fixed inset-0 bg-scrim/60 flex items-center justify-center z-[60] p-4"
          onClick={closeSeatModal}
        >
          <div
            className="bg-surface rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-center relative p-5 border-b border-outline">
              <h3 className="text-xl font-bold">
                مدیریت صندلی‌ها - {seatHall.name}
              </h3>
              <button
                onClick={closeSeatModal}
                className="absolute left-5 text-muted hover:text-content text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="p-5 grid lg:grid-cols-3 gap-5">
              <div className="lg:col-span-1 bg-surface/50 rounded-xl border border-outline p-4 text-center">
                <h4 className="font-semibold mb-3">
                  {editingSeatId ? "ویرایش صندلی" : "افزودن صندلی جدید"}
                </h4>

                {seatError && (
                  <div className="mb-3 text-sm bg-primary-container/10 border border-outline/30 text-muted rounded-lg px-3 py-2">
                    {seatError}
                  </div>
                )}

                <form onSubmit={submitSeat} className="space-y-3">
                  <div>
                    <label className="text-sm text-muted block mb-1">
                      ردیف
                    </label>
                    <input
                      name="row"
                      value={seatForm.row}
                      onChange={handleSeatFormChange}
                      placeholder="مثلا A"
                      className="w-full p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none text-center"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-sm text-muted block mb-1">
                      شماره
                    </label>
                    <input
                      name="number"
                      type="number"
                      value={seatForm.number}
                      onChange={handleSeatFormChange}
                      placeholder="مثلا 12"
                      className="w-full p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none text-center"
                      required
                    />
                  </div>

                  <div className="flex gap-2 justify-center">
                    <button
                      type="submit" disabled={change.busy}
                      className="min-w-24 theme-primary p-2.5 rounded-lg transition-colors font-medium"
                    >
                      {editingSeatId ? "ذخیره" : "افزودن"}
                    </button>

                    {editingSeatId && (
                      <button
                        type="button"
                        onClick={resetSeatForm}
                        className="min-w-24 bg-primary-container hover:bg-primary-container p-2.5 rounded-lg transition-colors"
                      >
                        انصراف
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="lg:col-span-2 bg-surface/50 rounded-xl border border-outline p-4">
                <h4 className="font-semibold mb-3">لیست صندلی‌ها</h4>

                {seatList.error ? <p role="alert">{seatList.error}</p> : seatLoading ? (
                  <p className="text-muted">در حال بارگذاری...</p>
                ) : seats.length === 0 ? (
                  <p className="text-muted">
                    صندلی‌ای برای این سالن ثبت نشده است.
                  </p>
                ) : (
                  <>
                    <div className="overflow-hidden rounded-lg border border-outline">
                      <table className="w-full text-center">
                        <thead>
                          <tr className="bg-surface text-muted text-sm">
                            <th className="p-3 text-center">ردیف</th>
                            <th className="p-3 text-center">شماره</th>
                            <th className="p-3 text-center">عملیات</th>
                          </tr>
                        </thead>
                        <tbody>
                          {seats.map((s) => (
                            <tr
                              key={s.id}
                              className="border-t border-outline hover:bg-primary-container/30"
                            >
                              <td className="p-3 text-center">{s.row}</td>
                              <td className="p-3 text-center">{s.number}</td>
                              <td className="p-3 text-center">
                                <div className="flex gap-2 items-center justify-center">
                                  <button
                                    onClick={() => startEditSeat(s)}
                                    className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1 rounded-lg text-sm"
                                  >
                                    ویرایش
                                  </button>
                                  <button
                                    onClick={() => deleteSeat(s.id)}
                                    className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1 rounded-lg text-sm"
                                  >
                                    حذف
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {seatCount > seatPageSize && (
                      <div className="flex items-center justify-center gap-3 mt-4">
                        <button
                          onClick={() => setSeatPage((p) => Math.max(1, p - 1))}
                          disabled={!seatHasPrev}
                          className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          قبلی
                        </button>

                        <span className="text-muted text-sm">
                          صفحه {seatPage} از {seatTotalPages}
                        </span>

                        <button
                          onClick={() => setSeatPage((p) => p + 1)}
                          disabled={!seatHasNext}
                          className="px-4 py-2 rounded-lg bg-primary-container hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          بعدی
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-outline flex justify-center">
              <button
                onClick={closeSeatModal}
                className="px-5 py-2 rounded-lg bg-primary-container hover:bg-primary-container transition-colors"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
