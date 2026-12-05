import { useEffect, useState, useRef } from "react";
import { useAuth } from "react-oidc-context";
import { useNavigate } from "react-router-dom";

function SignupComplete() {
  console.log("SignupComplete component rendered");
  const auth = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const redirectStarted = useRef(false);
  const signupStarted = useRef(false);

  async function completeSignup() {
    try {
      console.log("Calling POST /users/create_user");
      console.log("signupStarted:", signupStarted.current);
      const response = await fetch("http://localhost:8000/users/create_user", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.user.access_token}`,
        },
      });

      console.log("Create user status:", response.status);

      if (!response.ok) {
        const detail = await response.text();
        throw new Error(detail || "Failed to create application user");
      }

      console.log("Local user created successfully");
      navigate("/", { replace: true });
    } catch (err) {
      console.error("Signup error:", err);
      setError(err.message);
    }
  }

  useEffect(() => {
    console.log("SignupComplete MOUNTED");

    return () => {
      console.log("SignupComplete UNMOUNTED");
    };
  }, []);

  useEffect(() => {
    console.log("SignupComplete:", {
      isLoading: auth.isLoading,
      isAuthenticated: auth.isAuthenticated,
      hasUser: !!auth.user,
      hasAccessToken: !!auth.user?.access_token,
    });

    if (auth.isLoading) return;

    if (!auth.isAuthenticated || !auth.user?.access_token) {
      if (redirectStarted.current) return;

      console.log("No OIDC token. Starting authorization...");
      redirectStarted.current = true;

      auth
        .signinRedirect({
          state: { returnTo: "/signup-complete" },
        })
        .catch((err) => {
          console.error("OIDC redirect failed:", err);
          setError(err.message);
          redirectStarted.current = false;
        });

      return;
    }

    if (signupStarted.current) return;

    console.log("OIDC token available. Completing signup...");
    signupStarted.current = true;

    completeSignup();
  }, [auth.isLoading, auth.isAuthenticated, auth.user?.access_token]);

  if (error) return <p>Registration failed: {error}</p>;

  return <p>Completing your registration...</p>;
}

export default SignupComplete;
