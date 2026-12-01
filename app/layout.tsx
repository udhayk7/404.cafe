import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans, Pacifico } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const pacifico = Pacifico({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-script",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://404cafe.ugenix.in"),
  title: {
    default: "404.cafe — Smash Burgers & Mojitos in Thiruvalla, Kerala",
    template: "%s | 404.cafe",
  },
  description:
    "404.cafe in Thiruvalla, Kerala — fresh-to-order chicken & beef smash burgers, loaded burgers, and chilled mojitos. Open Saturday & Sunday, 4:00 PM – 9:00 PM.",
  alternates: {
    canonical: "/",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${plusJakarta.variable} ${pacifico.variable} overflow-x-hidden`}
    >
      <body className="min-h-screen bg-diner-cream-100 text-diner-espresso-800 font-sans antialiased overflow-x-hidden selection:bg-diner-burgundy-100 selection:text-diner-burgundy-900">
        {children}
      </body>
    </html>
  );
}
