/** Turn a raw sync error into something you can act on. */
export function humanizeSyncError(message: string): string {
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return 'No connection. It will retry when you are back online.';
  }
  if (/401|unauthorized/i.test(message)) {
    return "The app's passphrase or Notion token isn't being accepted. Check the Vercel environment variables.";
  }
  if (/rate.?limit|429/i.test(message)) return 'Notion is busy. Wait a minute, then try again.';
  if (/Category/.test(message)) return "Notion didn't accept the category. Pick one below.";
  if (/Equipment/.test(message)) return "Notion didn't accept the equipment. Pick one below.";
  return "Notion didn't accept this. Nothing is lost; it's still saved on this phone.";
}
