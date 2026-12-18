import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { publicApi, errorText } from "../lib/apiClient";

export default function ResetPassword() {
  const { uid, token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg("");

    if (password !== password2) {
      setMsg("تکرار رمز عبور یکسان نیست.");
      return;
    }

    setLoading(true);
    try {
      const res = await publicApi.post("/password/reset/confirm/", {
        uid,
        token,
        password,
      });
      setMsg(res.data?.detail || "رمز عبور با موفقیت تغییر کرد.");
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setMsg(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-transparent text-content flex items-center justify-center p-4">
      <div className="w-full max-w-md theme-panel rounded-2xl p-6">
        <h1 className="text-2xl font-bold mb-2">تنظیم رمز عبور جدید</h1>
        <p className="text-muted text-sm mb-5">رمز جدید را وارد کنید.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 outline-none"
            placeholder="رمز عبور جدید"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <input
            type="password"
            className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 outline-none"
            placeholder="تکرار رمز عبور جدید"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl theme-primary disabled:opacity-60"
          >
            {loading ? "در حال ثبت..." : "ثبت رمز جدید"}
          </button>
        </form>

        {msg && <p className="text-sm mt-4 text-muted">{msg}</p>}

        <Link to="/login" className="inline-block mt-5 text-sm text-muted hover:text-content">
          بازگشت به ورود
        </Link>
      </div>
    </div>
  );
}
