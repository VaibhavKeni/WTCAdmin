import { BrowserRouter, Routes, Route } from 'react-router-dom'
import AdminLogin from './pages/AdminLogin'
import AdminLayout from './pages/AdminLayout'
import AdminDashboardHome from './pages/admin/AdminDashboardHome'
import AdminEnquiries from './pages/admin/AdminEnquiries'
import AdminTestimonials from './pages/admin/AdminTestimonials'
import AdminWeddings from './pages/admin/AdminWeddings'
import AdminCoupleShots from './pages/admin/AdminCoupleShots'
import AdminWeddingFilms from './pages/admin/AdminWeddingFilms'
import AdminSettings from './pages/admin/AdminSettings'
import AdminGallery from './pages/admin/AdminGallery'
import AdminHomePage from './pages/admin/AdminHomePage'
import AdminPackages from './pages/admin/AdminPackages'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AdminLogin />} />
        <Route path="/login" element={<AdminLogin />} />
        <Route path="/dashboard" element={<AdminLayout />}>
          <Route index element={<AdminDashboardHome />} />
          <Route path="enquiries" element={<AdminEnquiries />} />
          <Route path="testimonials" element={<AdminTestimonials />} />
          <Route path="weddings" element={<AdminWeddings />} />
          <Route path="weddings/:slug" element={<AdminWeddings />} />
          <Route path="couple-shoots" element={<AdminCoupleShots />} />
          <Route path="couple-shoots/:slug" element={<AdminCoupleShots />} />
          <Route path="wedding-films" element={<AdminWeddingFilms />} />
          <Route path="wedding-films/:slug" element={<AdminWeddingFilms />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="gallery" element={<AdminGallery />} />
          <Route path="homepage" element={<AdminHomePage />} />
          <Route path="packages" element={<AdminPackages />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
