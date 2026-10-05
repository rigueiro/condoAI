import { Inter, Newsreader } from "next/font/google";

/** Body / UI typeface for the landing page (scoped, the app keeps Geist). */
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/** Refined editorial serif used for display headings and key figures. */
export const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  axes: ["opsz"],
});
