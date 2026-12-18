import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import HomePage from "./Pages/HomePage";
import LocationSession from "./LocationProvider";
import MovieDetails from "./Pages/MovieDetails";
import FavoritesPage from "./Pages/FavoritesPage";
import Login from "./Pages/Login";
import Register from "./Pages/Register";
import SeatSelection from "./Pages/SeatSelection";
import ProtectedRoute from "./ProtectedRoute";
import GenrePage from "./Pages/GenrePage";
import AdminLayout from "./Pages/Admin/AdminLayout";
import AdminDashboard from "./Pages/Admin/AdminDashboard";
import MovieAdmin from "./Pages/Admin/MovieAdmin";
import FilmContentAdmin from "./Pages/Admin/FilmContentAdmin";
import AdminCinemas from "./Pages/Admin/CinemaAdmin";
import AdminHalls from "./Pages/Admin/HallAdmin";
import HallLayoutAdmin from "./Pages/Admin/HallLayoutAdmin";
import DiscountAdmin from "./Pages/Admin/DiscountAdmin";
import AdmissionPage from "./Pages/AdmissionPage";
import WalletPage from "./Pages/WalletPage";
import AdminShowtimes from "./Pages/Admin/ShowtimeAdmin";
import AdminBookings from "./Pages/Admin/BookingAdmin";
import AdminRoute from "./Pages/Admin/AdminRoute";
import AdminUsers from "./Pages/Admin/UserAdmin";
import AdminLogin from "./Pages/Admin/AdminLogin";
import ProfilePage from "./Pages/ProfilePage";

import CheckoutPage from "./Pages/CheckoutPage";
import CartPage from "./Pages/CartPage";
import ForgotPassword from "./Pages/ForgotPassword";
import ResetPassword from "./Pages/ResetPassword";

function App() {
  return (
    <BrowserRouter>
      <LocationSession>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/movie/:id" element={<MovieDetails />} />
        <Route path="/favorites" element={<ProtectedRoute><FavoritesPage /></ProtectedRoute>} />
        <Route path="/admission" element={<ProtectedRoute><AdmissionPage /></ProtectedRoute>} />
        <Route path="/wallet" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
        <Route path="/genre/:label" element={<GenrePage />} />
        <Route path="/checkout/:bookingId" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
        <Route
          path="/cart"
          element={
            <ProtectedRoute>
              <CartPage />
            </ProtectedRoute>
          }
        />

       

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/seats/:showtimeId"
          element={
            <ProtectedRoute>
              <SeatSelection />
            </ProtectedRoute>
          }
        />


        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="movies" element={<MovieAdmin />} />
          <Route path="film-content" element={<FilmContentAdmin />} />
          <Route path="cinemas" element={<AdminCinemas />} />
          <Route path="halls" element={<AdminHalls />} />
          <Route path="halls/:id/layout" element={<HallLayoutAdmin />} />
          <Route path="showtimes" element={<AdminShowtimes />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="discounts" element={<DiscountAdmin />} />
          <Route path="users" element={<AdminUsers />} />
        </Route>
        <Route path="*" element={<main className="p-8 text-content">صفحه پیدا نشد. <Link to="/">بازگشت به خانه</Link></main>} />
      </Routes>
      </LocationSession>
    </BrowserRouter>
  );
}

export default App;
