import { useEffect, useState } from "react";
import { useAuth } from "react-oidc-context";
import { useLocation } from "react-router-dom";

function useCurrentUser() {
  const auth = useAuth();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState(null);

  async function fetchCurrentUser(accessToken) {
    try {
      const headers = {
        Authorization: `Bearer ${accessToken}`,
      };

      const response = await fetch("http://localhost:8000/users/me", {
        headers,
      });

      if (!response.ok) {
        throw new Error("Failed to retrieve current user");
      }

      const data = await response.json();
      setCurrentUser(data);
    } catch (err) {
      console.error(err);
      setCurrentUser(null);
    }
  }

  useEffect(() => {
    // Don't fetch the application user during signup
    const isSignupFlow =
      location.pathname === "/signup-complete" ||
      auth.user?.state?.returnTo === "/signup-complete";

    if (isSignupFlow) {
      setCurrentUser(null);
      return;
    }

    if (auth.isLoading) return;

    if (!auth.isAuthenticated) {
      setCurrentUser(null);
      return;
    }

    fetchCurrentUser(auth.user.access_token);
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    auth.user?.access_token,
    auth.user?.state?.returnTo,
    location.pathname,
  ]);

  return currentUser;
}

export default useCurrentUser;
