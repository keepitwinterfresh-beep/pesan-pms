import type { Metadata } from 'next'
import './globals.css'
import { AuthProvider } from '@/components/auth-provider'
import { AppModeProvider } from '@/components/app-mode-provider'
import { Toaster } from '@/components/ui/sonner'

export const metadata: Metadata = {
  title: 'P2L AMS',
  description: 'Property management system for hotels, homestays, villas, and other accommodation properties',
  generator: 'Next.js',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>
        <AppModeProvider>
          <AuthProvider>
            {children}
            <Toaster />
          </AuthProvider>
        </AppModeProvider>
      </body>
    </html>
  )
}
