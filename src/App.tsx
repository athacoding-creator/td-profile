import { lazy, Suspense, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./hooks/useAuth";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ThemeProvider } from "@/components/theme-provider";
import { LanguageProvider } from "@/i18n";
import { RequireAuth } from "@/components/RequireAuth";
import { Analytics } from "@vercel/analytics/react";
import Index from "./pages/Index";

const Auth = lazy(() => import("./pages/Auth"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const EventDetail = lazy(() => import("./pages/EventDetail"));
const ScanQR = lazy(() => import("./pages/ScanQR"));
const ScanSuccess = lazy(() => import("./pages/ScanSuccess"));
const ScanLanding = lazy(() => import("./pages/ScanLanding"));
const Poin = lazy(() => import("./pages/Poin"));
const Riwayat = lazy(() => import("./pages/Riwayat"));
const Events = lazy(() => import("./pages/Events"));
const Shop = lazy(() => import("./pages/Shop"));
const ShopOrders = lazy(() => import("./pages/ShopOrders"));
const ShopOrderDetail = lazy(() => import("./pages/ShopOrderDetail"));
const Profil = lazy(() => import("./pages/Profil"));
const AttendanceQR = lazy(() => import("./pages/AttendanceQR"));
const DownloadApp = lazy(() => import("./pages/DownloadApp"));
const Payment = lazy(() => import("./pages/Payment"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminEvents = lazy(() => import("./pages/admin/Events"));
const AdminPrograms = lazy(() => import("./pages/admin/Programs"));
const AdminEventTypes = lazy(() => import("./pages/admin/EventTypes"));
const AdminPendaftar = lazy(() => import("./pages/admin/Pendaftar"));
const AdminKehadiran = lazy(() => import("./pages/admin/Registrations"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminRedemptions = lazy(() => import("./pages/admin/Redemptions"));
const AdminPoin = lazy(() => import("./pages/admin/Poin"));
const AdminMerchandise = lazy(() => import("./pages/admin/Merchandise"));

const AdminSettings = lazy(() => import("./pages/admin/Settings"));
const AdminBanners = lazy(() => import("./pages/admin/Banners"));
const AdminDonations = lazy(() => import("./pages/admin/Donations"));
const AdminQrisManager = lazy(() => import("./pages/admin/QrisManager"));
const AdminScan = lazy(() => import("./pages/admin/Scan"));
const AdminPasswordResets = lazy(() => import("./pages/admin/PasswordResets"));
const AdminShopDashboard = lazy(() => import("./pages/admin/ShopDashboard"));
const AdminShopProducts = lazy(() => import("./pages/admin/ShopProducts"));
const AdminShopSettings = lazy(() => import("./pages/admin/ShopSettings"));
const AdminHabitTracker = lazy(() => import("./pages/admin/HabitTracker"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const PageFallback = () => (
  <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
    Memuat…
  </div>
);

const Shell = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const isAdmin = pathname.startsWith("/admin");
  if (isAdmin) {
    return <div className="min-h-screen w-full bg-background">{children}</div>;
  }
  return (
    <div className="min-h-screen w-full bg-muted/40 flex justify-center">
      <div className="relative w-full max-w-[480px] min-h-screen bg-background shadow-2xl overflow-hidden">
        {children}
      </div>
    </div>
  );
};

const RoutedErrorBoundary = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
};

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="td-ui-theme">
        <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AuthProvider>
              <Shell>
              <RoutedErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
                  <Route path="/event/:id" element={<EventDetail />} />
                  <Route path="/event/:id/bayar" element={<RequireAuth><Payment /></RequireAuth>} />
                  <Route path="/event/:id/scan" element={<RequireAuth><ScanQR /></RequireAuth>} />
                  <Route path="/event/:id/sukses" element={<RequireAuth><ScanSuccess /></RequireAuth>} />
                  <Route path="/scan" element={<ScanLanding />} />
                  <Route path="/poin" element={<RequireAuth><Poin /></RequireAuth>} />
                  <Route path="/riwayat" element={<RequireAuth><Riwayat /></RequireAuth>} />
                  <Route path="/event" element={<Events />} />
                  <Route path="/kelas" element={<Navigate to="/event" replace />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/shop/orders" element={<RequireAuth><ShopOrders /></RequireAuth>} />
                  <Route path="/shop/orders/:id" element={<RequireAuth><ShopOrderDetail /></RequireAuth>} />
                  <Route path="/profil" element={<RequireAuth><Profil /></RequireAuth>} />
                  <Route path="/profil/qr" element={<RequireAuth><AttendanceQR /></RequireAuth>} />
                  <Route path="/profil/download" element={<DownloadApp />} />
                  <Route path="/admin" element={<RequireAuth allowedRoles={["admin", "staff", "cashier"]}><AdminLayout /></RequireAuth>}>
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<AdminDashboard />} />
                    <Route path="event" element={<AdminEvents />} />
                    <Route path="banner" element={<AdminBanners />} />
                    <Route path="program" element={<AdminPrograms />} />
                    <Route path="tipe-event" element={<AdminEventTypes />} />
                    <Route path="pendaftar" element={<AdminPendaftar />} />
                    <Route path="kehadiran" element={<AdminKehadiran />} />
                    <Route path="poin" element={<AdminPoin />} />
                    <Route path="penukaran" element={<AdminRedemptions />} />
                    <Route path="akun" element={<AdminUsers />} />
                    <Route path="pembayaran" element={<AdminDonations />} />
                    <Route path="qris" element={<AdminQrisManager />} />
                    <Route path="merchandise" element={<AdminMerchandise />} />
                    <Route path="scan" element={<AdminScan />} />
                    <Route path="reset-password" element={<AdminPasswordResets />} />
                    <Route path="shop" element={<AdminShopDashboard />} />
                    <Route path="shop/products" element={<AdminShopProducts />} />
                    <Route path="shop/settings" element={<AdminShopSettings />} />
                    <Route path="habit-tracker" element={<AdminHabitTracker />} />
                    <Route path="pengaturan" element={<AdminSettings />} />
                  </Route>
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
              </RoutedErrorBoundary>
              </Shell>
            </AuthProvider>
          </BrowserRouter>
          <Analytics />
        </TooltipProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
