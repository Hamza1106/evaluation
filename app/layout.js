import './globals.css';

export const metadata = {
  title: 'Venture Bazaar 2026 Jury',
  description: 'Jury scoring for Venture Bazaar 2026, Sukkur IBA University',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0E3B2E',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=Manrope:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
