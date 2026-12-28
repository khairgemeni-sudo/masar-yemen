import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { OfflineProvider } from '@/components/OfflineProvider';
import { AppShell } from '@/components/AppShell';
import { SplashScreen } from '@/components/SplashScreen';

export const metadata: Metadata = {
  title: 'مسار اليمن — دليل السفر والباصات والسيارات الموثق',
  description:
    'دليل أرقام السائقين ومكاتب النقل والتسعيرة الرسمية والاسترشادية بين المحافظات اليمنية — يعمل بالإنترنت وبدون إنترنت.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'مسار اليمن',
  },
};

export const viewport: Viewport = {
  themeColor: '#2563EB',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className="font-sans antialiased bg-sand-100 dark:bg-[#0B1226] text-ink-900 dark:text-[#EEF3FF]">
        <ThemeProvider>
          <SplashScreen />
          <AuthProvider>
            <OfflineProvider>
              <AppShell>{children}</AppShell>
            </OfflineProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
