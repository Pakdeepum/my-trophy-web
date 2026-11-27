import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { AppHeader } from '@/components/layout/AppHeader';
import { WordingProvider } from '@/components/wording/WordingProvider';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'MyTrophy',
  description: 'GPX to 3D terrain trophy',
};

/**
 * Root layout: wording provider (th by default) and the app header.
 */
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="th"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <WordingProvider>
          <AppHeader />
          {children}
        </WordingProvider>
      </body>
    </html>
  );
}
