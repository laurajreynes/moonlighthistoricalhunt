import { Alegreya, Alegreya_Sans } from "next/font/google";
import VisitCounter from "./components/visit-counter";
import "./globals.css";

const display = Alegreya({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const body = Alegreya_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata = {
  metadataBase: new URL("https://moonlighthistoricalhunt.vercel.app"),
  title: "Black Mountain Historical Hunt | Moonlight Mountain Escape",
  description:
    "A scavenger hunt through the history of Black Mountain and Montreat, from Moonlight Mountain Escape.",
};

export const viewport = {
  themeColor: "#1d2f20",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} font-body antialiased`}>
        {children}
        <VisitCounter />
      </body>
    </html>
  );
}
