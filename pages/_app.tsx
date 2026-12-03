import type { AppProps } from 'next/app';
import dynamic from 'next/dynamic';
import Head from 'next/head';
import '@/index.css';

// The existing streaming UI uses browser-only APIs. Mount its shared providers
// on the client while Next owns routing and the server-side document.
const App = dynamic(() => import('@/App'), { ssr: false });
export default function NextApp({ Component, pageProps }: AppProps) {
  return <><Head><title>I'm Live — Go live in a click. Watch in real time.</title></Head><App><Component {...pageProps} /></App></>;
}
