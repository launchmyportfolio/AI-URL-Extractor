/**
 * Admin dashboard home page for testing extraction requests.
 */
import Head from "next/head";
import { UrlTester } from "../components/UrlTester";

export default function HomePage() {
  return (
    <>
      <Head>
        <title>Ecommerce-AI-Scraper-Ollama</title>
        <meta
          name="description"
          content="Extract books.toscrape.com product data from URLs or uploaded HTML files with Playwright, Cheerio, and local Ollama."
        />
      </Head>
      <UrlTester />
    </>
  );
}
