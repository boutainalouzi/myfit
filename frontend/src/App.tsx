import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { LiveMirrorPage } from './pages/LiveMirrorPage';
import { PhotoTryonPage } from './pages/PhotoTryonPage';
import { WardrobePage } from './pages/WardrobePage';
import { OutfitBuilderPage } from './pages/OutfitBuilderPage';
import { MyLooksPage } from './pages/MyLooksPage';
import { SharedLookPage } from './pages/SharedLookPage';
import { PremiumPage } from './pages/PremiumPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-white text-[#111111]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/mirror" element={<LiveMirrorPage />} />
              <Route path="/photo-tryon" element={<PhotoTryonPage />} />
              <Route path="/premium" element={<PremiumPage />} />
              <Route path="/looks/shared/:shareToken" element={<SharedLookPage />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/wardrobe"
                element={
                  <ProtectedRoute>
                    <WardrobePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/outfits"
                element={
                  <ProtectedRoute>
                    <OutfitBuilderPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/looks"
                element={
                  <ProtectedRoute>
                    <MyLooksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
