// The browsers Instagram, Facebook, Messenger, Threads and TikTok open links in. Google refuses to sign in
// from them (disallowed_useragent), and a sign-in email opens in another browser, which does not know the
// person came for their card. Each of these apps puts its name in the User-Agent.
const IN_APP_BROWSER = /Instagram|FBAN|FBAV|FB_IAB|Barcelona|musical_ly|BytedanceWebview/;

export function isInAppBrowser(userAgent: string | null | undefined): boolean {
  return Boolean(userAgent && IN_APP_BROWSER.test(userAgent));
}
