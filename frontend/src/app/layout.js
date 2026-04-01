import "./globals.css";
import ErrorBoundary from "../components/ErrorBoundary";
import Sidebar from "../components/Sidebar";

export const metadata = {
  title: "AI BI Platform — CI Edition",
  description: "Competitive Intelligence for the Indian laptop e-commerce market",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ overflow: 'hidden', margin: 0, padding: 0 }}>
        <Sidebar />
        <main style={{
          marginLeft: '200px',
          height: '100vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </main>
      </body>
    </html>
  );
}
