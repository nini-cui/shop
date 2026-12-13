import { useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { useAuth } from "react-oidc-context";

import ProductsPage from "./components/pages/ProductsPage";
import CartPage from "./components/pages/CartPage";
import ProductForm from "./components/products/ProductForm";
import AuthPage from "./components/auth/AuthPage";
import SignupComplete from "./components/auth/SignupComplete";
import ProtectedRoute from "./components/auth/ProtectedRoute";

function AppRoutes() {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const returnTo = auth.user?.state?.returnTo;

  const previousDeps = useRef(null);
  const returnToHandled = useRef(false);

  useEffect(() => {
    const currentDeps = {
      isLoading: auth.isLoading,
      isAuthenticated: auth.isAuthenticated,
      returnTo,
      pathname: location.pathname,
      navigate,
    };

    if (previousDeps.current) {
      console.table(
        Object.keys(currentDeps).map((key) => ({
          dependency: key,
          previous: previousDeps.current[key],
          current: currentDeps[key],
          changed: !Object.is(previousDeps.current[key], currentDeps[key]),
        })),
      );
    } else {
      console.log("First effect execution");
    }

    previousDeps.current = currentDeps;

    if (auth.isLoading || !auth.isAuthenticated) return;

    if (returnTo === "/signup-complete" && !returnToHandled.current) {
      returnToHandled.current = true;

      console.log("Handling OIDC return path:", returnTo);

      if (location.pathname !== returnTo) {
        navigate(returnTo, { replace: true });
      }
    }
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    returnTo,
    location.pathname,
    navigate,
  ]);

  console.log("Current URL:", window.location.href);
  console.log("OIDC user state:", auth.user?.state);

  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />

      <Route path="/signup-complete" element={<SignupComplete />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<ProductsPage />} />
        <Route path="/products/create" element={<ProductForm />} />
        <Route path="/products/:productId/edit" element={<ProductForm />} />
        <Route path="/cart" element={<CartPage />} />
      </Route>
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
