import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { publicApi, errorText } from "../lib/apiClient";
import BrandLogo from "../BrandLogo";

const inputClass = "w-full min-h-[44px] rounded-xl border border-outline/15 bg-surface/40 px-3 py-2 text-sm text-content placeholder-muted outline-none transition focus:border-outline focus:ring-2 focus:ring-primary/30";
const labelClass = "mb-1 block text-sm font-medium text-muted";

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

      <header className="w-full px-3 py-2 flex items-center justify-between gap-2 border-b border-outline/10 backdrop-blur-md bg-surface/30 sm:px-6">
        <Link to="/" className="flex items-center gap-2">
          <BrandLogo />
        </Link>
        <Link
          to="/"
          style={{ color: "var(--theme-text)" }}
          className="text-sm px-2 py-2 rounded-full bg-surface-tonal/10 hover:bg-surface-tonal/20 transition sm:px-4"
        >
          بازگشت به خانه
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-4">
        <div className="w-full max-w-[360px]">
          <div className="theme-panel rounded-2xl shadow-2xl p-4 sm:px-6">
            <div className="text-center mb-4">
              <div className="mb-2 flex justify-center">
                <BrandLogo iconOnly />
              </div>
              <h2 style={{ color: "var(--theme-text)" }} className="text-xl font-extrabold">
                ساخت حساب جدید
              </h2>
              <p className="text-muted text-sm mt-1">
                عضو شو و بلیط فیلم محبوبت رو رزرو کن
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-2.5 text-start">
              <div>
                <label htmlFor="register-username" className={labelClass}>
                  نام کاربری
                </label>
                <input
                  type="text"
                  id="register-username"
                  name="username"
                  onChange={handleChange}
                  required
                  placeholder="یک نام کاربری انتخاب کنید"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="register-email" className={labelClass}>ایمیل بازیابی</label>
                <input id="register-email" name="email" type="email" dir="ltr" required
                  onChange={handleChange} className={inputClass} />
              </div>
              <div>
                <label htmlFor="register-phone" className={labelClass}>
                  شماره تلفن
                </label>
                <input
                  type="text"
                  id="register-phone"
                  name="phone_number"
                  onChange={handleChange}
                  placeholder="09xxxxxxxxx"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="register-password" className={labelClass}>
                  رمز عبور
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="register-password"
                    name="password"
                    onChange={handleChange}
                    required
                    placeholder="••••••••"
                    className={`${inputClass} pl-10`}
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
                className="w-full min-h-[44px] py-2 rounded-xl text-sm font-bold theme-primary active:scale-[0.98] transition shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? 'در حال ثبت‌نام...' : 'ثبت‌نام'}
              </button>
            </form>

            <p className="text-center text-sm text-muted mt-3">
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
