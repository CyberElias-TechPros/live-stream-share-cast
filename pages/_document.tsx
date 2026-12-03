import { Html, Head, Main, NextScript } from 'next/document';
export default function Document() {
  return <Html lang="en" className="dark"><Head>
    <meta name="theme-color" content="#08070c" />
    <meta name="description" content="Turn your camera into a broadcast. Share one link, and anyone can tune in instantly." />
    <meta name="author" content="I'm Live" />
    <meta property="og:title" content="I'm Live — Go live in a click. Watch in real time." />
    <meta property="og:description" content="Turn your camera into a broadcast. Share one link, and anyone can tune in instantly." />
    <meta property="og:type" content="website" /><meta property="og:image" content="/og-image.svg" />
    <meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content="/og-image.svg" />
    <meta name="mobile-web-app-capable" content="yes" /><meta name="apple-mobile-web-app-capable" content="yes" /><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <link rel="manifest" href="/manifest.webmanifest" /><link rel="icon" href="/app-icon.svg" type="image/svg+xml" /><link rel="alternate icon" href="/favicon.ico" />
    <link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
    <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,300..800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  </Head><body><Main /><NextScript /></body></Html>;
}
