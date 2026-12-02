
/*
 * Shared session guard for pages other than the main dashboard.
 * Redirects to the login page if there is no valid session token.
 */
(function () {
  const API_BASE =
    "https://google-drive-json-editor-api.laurencengankem.workers.dev";

  const TOKEN_KEY = "json_editor_session";

  function redirectToLogin() {
    location.href = "index.html";
  }

  async function requireSession() {
    const token = sessionStorage.getItem(TOKEN_KEY);

    if (!token) {
      redirectToLogin();
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/verify`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        sessionStorage.removeItem(TOKEN_KEY);
        redirectToLogin();
      }
    } catch {
      // Network error: stay on the page rather than bouncing the user.
      // Any later call to the Worker will redirect if the session
      // turns out to be genuinely invalid.
    }
  }

  requireSession();
})();
