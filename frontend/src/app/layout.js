import "./globals.css";

export const metadata = {
  title: "AI BI Platform Dashboard",
  description: "Analytics and AI insights for quote intelligence",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
