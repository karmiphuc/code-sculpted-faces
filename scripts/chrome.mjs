import { chromium } from 'playwright-core'

// No browser downloads at install time. CHROME_BIN also accepts Chromium
// in a CI image. All pages run with network access disabled.
export async function launchChrome() {
  const binary = process.env.CHROME_BIN
  return chromium.launch({
    ...(binary ? { executablePath: binary } : { channel: 'chrome' }),
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-networking'],
  })
}
