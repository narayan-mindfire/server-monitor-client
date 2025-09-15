import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Suspense, lazy } from "react";
import { Toaster } from "./components/ui/sonner";
import PrivateRoute from "./components/PrivateRoute"; // Import PrivateRoute

// Lazy load components
const Status = lazy(() => import("./pages/Status"));
const StatusDetail = lazy(() => import("./pages/StatusDetail"));
const Auth = lazy(() => import("./pages/auth/Auth"));

// Loading component
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
    <div className="flex flex-col items-center gap-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      <p className="text-gray-600 text-sm">Loading...</p>
    </div>
  </div>
);

const App = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public route */}
          <Route path="/auth" element={<Auth />} />

          {/* Protected routes */}
          <Route element={<PrivateRoute />}>
            <Route path="/status" element={<Status />} />
            <Route path="/status/:id" element={<StatusDetail />} />
          </Route>

          {/* Redirect for all unmatched routes */}
          <Route path="/" element={<Navigate to="/status" />} />

          {/* Fallback for any other undefined route */}
          <Route path="*" element={<Navigate to="/status" />} />
        </Routes>
      </Suspense>
      <Toaster />
    </BrowserRouter>
  );
};

export default App;
