const adminLink = document.getElementById('header-admin');

if (adminLink) {
  const endpoint = new URL(
    '/api/catalog/moderation/access',
    adminLink.dataset.origin
  );

  async function checkAdmin() {
    adminLink.hidden = true;
    try {
      const response = await fetch(endpoint, {
        credentials: 'include',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
      });
      adminLink.hidden = response.status !== 204;
    } catch {
      adminLink.hidden = true;
    }
  }

  // Recheck on browser history restores as well as on normal navigation.
  addEventListener('pageshow', checkAdmin);
}
