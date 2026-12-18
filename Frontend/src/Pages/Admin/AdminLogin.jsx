import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "../../lib/apiClient";

function AdminLogin() {
  const [formData, setFormData] = useState({ username: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  ;
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await login(formData, true);
      navigate("/admin");
    } catch (err) {
      setError(err.response?.data?.detail || "اطلاعات ورود اشتباه است");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="theme-panel mx-auto my-12 w-full max-w-md rounded-2xl p-8 text-content">
      <h2>Admin Login</h2>
      {error && <p style={{ color: "var(--theme-text)" }}>{error}</p>}
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <input className="w-full rounded-lg border p-3" name="username" placeholder="username" onChange={handleChange} />
        <br />
        <input
          className="w-full rounded-lg border p-3"
          type="password"
          name="password"
          placeholder="password"
          onChange={handleChange}
        />
        <br />
        <button className="theme-primary w-full rounded-lg p-3 disabled:opacity-50" disabled={loading}>
          {loading ? "Loading..." : "Login"}
        </button>
      </form>
    </div>
  );
}

export default AdminLogin;
