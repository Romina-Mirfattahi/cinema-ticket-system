import { useState } from "react";
import { Link } from "react-router-dom";
import { publicApi } from "../lib/apiClient";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg("");

    try {
      const res = await publicApi.post("/password/forgot/", { email });
      setMsg(res.data?.detail || "اگر ایمیل معتبر باشد، لینک ارسال می‌شود.");
    } catch {
      setMsg("خطا در ارسال درخواست.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-transparent text-content flex items-center justify-center p-4">
      <div className="w-full max-w-md theme-panel rounded-2xl p-6">
        <h1 className="text-2xl font-bold mb-2" style={{color:"var(--theme-text)" , fontSize:"30px"}}>فراموشی رمز عبور</h1>
        
        <p className="text-muted text-sm mb-10">ایمیل خود را وارد کنید.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 outline-none"
            placeholder="ایمیل"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl theme-primary disabled:opacity-60"
          >
            {loading ? "در حال ارسال..." : "ارسال لینک بازیابی"}
          </button>
        </form>

        {msg && <p className="text-sm text-muted mt-4">{msg}</p>}

        <Link to="/login" className="inline-block mt-5 text-sm text-muted hover:text-content">
          بازگشت به ورود
        </Link>
      </div>
    </div>
  );
}
