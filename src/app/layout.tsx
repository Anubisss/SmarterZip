import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import React from 'react';

import './globals.css';

import Chat from './chat/chat';
import SimulationBanner from './components/simulationBanner';
import Providers from './providers/providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'SmarterZip',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>
          <SimulationBanner />
          {children}
          <Chat />
        </Providers>
      </body>
    </html>
  );
}
