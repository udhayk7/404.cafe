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
  title: "404.cafe — Artisan Smashed Burgers & Vintage Diner",
  description: "Boutique burger joint serving handcrafted smashed burgers and crisp sides with retro American diner charm.",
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
