import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Fidelity Portfolio Rebalancer',
  description: 'Upload your Fidelity positions CSV and get rebalancing instructions.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="bg-white text-gray-900 antialiased">{children}</body>
    </html>
  )
}
