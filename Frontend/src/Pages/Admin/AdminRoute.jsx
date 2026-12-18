import { currentUser } from "../../lib/apiClient";
import { Navigate } from "react-router-dom";

function AdminRoute({ children }) {
  const token = localStorage.getItem("access_token");
  const user = currentUser();

  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!user || user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default AdminRoute;
