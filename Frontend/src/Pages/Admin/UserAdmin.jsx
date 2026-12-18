import { useState } from "react";
import useApi, { usePage, useMutation } from "../../hooks/useApi";

const EMPTY = {
  username: "",
  email: "",
  first_name: "",
  last_name: "",
  password: "",
  password2: "",
};

export default function UserAdmin() {
  const { request } = useApi();
  const list = usePage("/users/");
  const { rows: users, page, setPage, count, pageSize, totalPages, hasNext, hasPrev } = list;
  const change = useMutation();
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);


  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const openCreate = () => {
    setForm(EMPTY);
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (u) => {
    setForm({
      username: u.username ?? "",
      email: u.email ?? "",
      first_name: u.first_name ?? "",
      last_name: u.last_name ?? "",
      password: "",
      password2: "",
    });
    setEditingId(u.id);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingId(null);
    setForm(EMPTY);
  };

  const handleSubmit = async () => {

    if (!editingId) {
      if (!form.password) {
        alert("رمز عبور الزامی است.");
        return;
      }
      if (form.password !== form.password2) {
        alert("تکرار رمز با رمز اصلی برابر نیست.");
        return;
      }
    } else if (form.password && form.password !== form.password2) {
      alert("تکرار رمز با رمز اصلی برابر نیست.");
      return;
    }

    const method = editingId ? "PATCH" : "POST";
    const endpoint = editingId ? `/users/${editingId}/` : "/users/";

    const payload = { ...form };
    delete payload.password2;

    if (editingId && !payload.password) {
      delete payload.password;
    }

    await request(method, endpoint, payload);
    closeModal();
    list.refetch();
  };

  const handleDelete = async (id) => {
    if (!confirm("حذف شود؟")) return;
    await request("DELETE", `/users/${id}/`);
    if (users.length === 1 && page > 1) {
      setPage(page - 1);
    } else {
      list.refetch();
    }
  };

  if (list.error) return <p role="alert">{list.error} <button onClick={list.refetch}>تلاش دوباره</button></p>;
  if (list.loading) return <p>در حال دریافت اطلاعات…</p>;
  const message = change.error;

  return (
    <div className="text-content">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">مدیریت کاربران</h2>
        <button
          onClick={openCreate}
          className="theme-primary text-content px-4 py-2 rounded-lg transition-colors"
        >
          + افزودن کاربر
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-outline bg-surface/60 shadow-lg">
        <table className="w-full text-center">
          <thead>
            <tr className="bg-surface text-muted text-sm">
              <th className="p-4 font-semibold text-center">نام کاربری</th>
              <th className="p-4 font-semibold text-center">ایمیل</th>
              <th className="p-4 font-semibold text-center">نام</th>
              <th className="p-4 font-semibold text-center">نام خانوادگی</th>
              <th className="p-4 font-semibold text-center">عملیات</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr
                key={u.id}
                className="border-t border-outline hover:bg-primary-container/40 transition-colors"
              >
                <td className="p-4 font-medium text-center">{u.username}</td>
                <td className="p-4 text-muted text-center">
                  {u.email || "-"}
                </td>
                <td className="p-4 text-muted text-center">
                  {u.first_name || "-"}
                </td>
                <td className="p-4 text-muted text-center">
                  {u.last_name || "-"}
                </td>
                <td className="p-4 text-center">
                  <div className="flex gap-2 justify-center items-center">
                    <button
                      onClick={() => openEdit(u)}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      ویرایش
                    </button>
                    <button
                      disabled={change.busy} onClick={() => change.run(() => handleDelete(u.id))}
                      className="bg-primary-container/20 text-muted hover:bg-primary-container/30 px-3 py-1.5 rounded-lg text-sm transition-colors"
                    >
                      حذف
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {users.length === 0 && (
              <tr>
                <td colSpan="5" className="p-8 text-center text-muted">
                  کاربری ثبت نشده است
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
                {editingId ? "ویرایش کاربر" : "افزودن کاربر جدید"}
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
                <label className="text-sm text-muted">نام کاربری</label>
                <input
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                  required
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">ایمیل</label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">نام</label>
                <input
                  name="first_name"
                  value={form.first_name}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-sm text-muted">نام خانوادگی</label>
                <input
                  name="last_name"
                  value={form.last_name}
                  onChange={handleChange}
                  className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                />
              </div>

              {!editingId && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-sm text-muted">رمز عبور</label>
                    <input
                      type="password"
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                      required
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-sm text-muted">
                      تکرار رمز عبور
                    </label>
                    <input
                      type="password"
                      name="password2"
                      value={form.password2}
                      onChange={handleChange}
                      className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                      required
                    />
                  </div>
                </>
              )}

              {editingId && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-sm text-muted">
                      رمز عبور جدید (اختیاری)
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-sm text-muted">
                      تکرار رمز عبور جدید
                    </label>
                    <input
                      type="password"
                      name="password2"
                      value={form.password2}
                      onChange={handleChange}
                      className="p-2.5 rounded-lg bg-primary-container text-content focus:ring-2 focus:ring-primary outline-none"
                    />
                  </div>
                </>
              )}

              <div className="flex gap-3 md:col-span-2 pt-2">
                <button
                  type="submit" disabled={change.busy}
                  className="flex-1 theme-primary p-2.5 rounded-lg transition-colors font-medium"
                >
                  {editingId ? "ذخیره تغییرات" : "افزودن کاربر"}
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
