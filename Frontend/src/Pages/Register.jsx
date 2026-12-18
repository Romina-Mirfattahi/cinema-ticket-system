import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { publicApi, errorText } from "../lib/apiClient";
import BrandLogo from "../BrandLogo";

function Register() {
  const [formData, setFormData] = useState({ username: '', password: '', phone_number: '', email: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const [toast, setToast] = useState({
    show: false,
    type: 'success',
    text: '',
  });
  const toastTimerRef = useRef(null);

  const showToast = (type, text, duration = 2200) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);

    setToast({ show: true, type, text });

    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, duration);
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await publicApi.post('/register/', formData);

      showToast('success', 'ثبت‌نام با موفقیت انجام شد! حالا وارد شوید.', 1400);

      setTimeout(() => {
        navigate('/login');
      }, 900);
    } catch (error) {
      console.error(error);

      showToast('error', errorText(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-transparent flex flex-col">
      <div
        className={`fixed top-5 left-5 z-[100] transition-all duration-300 ${
          toast.show
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <div
          className={`min-w-[240px] max-w-[320px] px-4 py-3 rounded-xl shadow-xl border text-sm font-semibold ${
            toast.type === 'error'
              ? 'bg-primary-container/95 border-outline text-content'
              : 'bg-primary-container/95 border-outline text-content'
          }`}
        >
          {toast.text}
        </div>
      </div>

      <header className="w-full px-6 py-4 flex items-center justify-between border-b border-outline/10 backdrop-blur-md bg-surface/30">
        <Link to="/" className="flex items-center gap-2">
          <BrandLogo />
        </Link>
        <Link
          to="/"
          style={{ color: "var(--theme-text)" }}
          className="text-sm px-4 py-2 rounded-full bg-surface-tonal/10 hover:bg-surface-tonal/20 transition"
        >
          بازگشت به خانه
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="theme-panel rounded-3xl shadow-2xl p-8">
            <div className="text-center mb-8">
              <div className="mx-auto w-16 h-16 rounded-2xl theme-primary flex items-center justify-center text-3xl mb-4 shadow-lg">
                🎟️
              </div>
              <h2 style={{ color: "var(--theme-text)" }} className="text-3xl font-extrabold">
                ساخت حساب جدید
              </h2>
              <p className="text-muted text-sm mt-2">
                عضو شو و بلیط فیلم محبوبت رو رزرو کن
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label style={{ color: 'var(--theme-muted)' }} className="block text-sm font-medium mb-2">
                  نام کاربری
                </label>
                <input
                  type="text"
                  name="username"
                  onChange={handleChange}
                  required
                  placeholder="یک نام کاربری انتخاب کنید"
                  style={{ color: "var(--theme-text)" }}
                  className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 placeholder-muted outline-none focus:border-outline focus:ring-2 focus:ring-primary/30 transition"
                />
              </div>

              <label className="block text-content">ایمیل بازیابی
                <input name="email" type="email" dir="ltr" required onChange={handleChange}
                  className="mt-2 w-full rounded-xl border border-outline/15 bg-surface/40 px-4 py-3" />
              </label>
              <div>
                <label style={{ color: 'var(--theme-muted)' }} className="block text-sm font-medium mb-2">
                  شماره تلفن
                </label>
                <input
                  type="text"
                  name="phone_number"
                  onChange={handleChange}
                  placeholder="09xxxxxxxxx"
                  style={{ color: "var(--theme-text)" }}
                  className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 placeholder-muted outline-none focus:border-outline focus:ring-2 focus:ring-primary/30 transition"
                />
              </div>

              <div>
                <label style={{ color: 'var(--theme-muted)' }} className="block text-sm font-medium mb-2">
                  رمز عبور
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    onChange={handleChange}
                    required
                    placeholder="••••••••"
                    style={{ color: "var(--theme-text)" }}
                    className="w-full px-4 py-3 rounded-xl bg-surface/40 border border-outline/15 placeholder-muted outline-none focus:border-outline focus:ring-2 focus:ring-primary/30 transition pl-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted hover:text-content transition text-sm"
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl font-bold theme-primary active:scale-[0.98] transition shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'در حال ثبت‌نام...' : 'ثبت‌نام'}
              </button>
            </form>

            <p className="text-center text-sm text-muted mt-6">
              قبلاً حساب ساختی؟{' '}
              <Link to="/login" className="text-muted hover:text-content font-medium">
                وارد شو
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Register;
