/**
 * Next.js custom App that loads the shared Tailwind and global styles.
 */
import type { AppProps } from "next/app";
import "../app/globals.css";

export default function App({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
