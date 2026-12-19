export function formatUserFriendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(err instanceof Error)) return fallback
  const msg = err.message.trim()
  if (!msg) return fallback

  if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('Load failed')) {
    return 'Unable to reach the server. Please check your internet connection and try again.'
  }

  if (msg.includes('Authentication required') || msg.includes('Invalid or expired authentication session')) {
    return 'Your login session has expired. Please sign out and sign back in, then try saving again.'
  }

  if (msg.includes('URL must start with https://')) {
    return 'Please enter a valid link starting with https:// or http:// (or leave the URL field empty).'
  }

  if (msg.includes('CSRF')) {
    return 'Security token expired. Please refresh the page and try saving again.'
  }

  if (msg.includes('Request failed with status 500') || msg.includes('internal server error')) {
    return 'A server error occurred while saving. Please try again in a moment.'
  }

  return msg
}
