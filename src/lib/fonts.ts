import { Inter, Newsreader } from "next/font/google";

/** Body / UI typeface for the whole app. */
export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/** Refined editorial serif used for page titles (h1), the brand wordmark and key figures. */
export const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  axes: ["opsz"],
});
