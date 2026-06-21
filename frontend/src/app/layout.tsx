import type { Metadata } from 'next';
import './globals.css';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Finnmate | AI-Powered Virtual Equity Research Firm',
  description: 'Democratizing institutional-quality investment research with an 18-agent collaborative intelligence platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full scroll-smooth">
      <body className="min-h-full flex flex-col bg-[#090d16] text-slate-100 antialiased selection:bg-cyan-500 selection:text-[#090d16]">
        {/* Main Header */}
        <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-slate-800 bg-[#090d16]/75 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-8">
              {/* Logo */}
              <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition">
                <span className="h-8 w-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-bold text-[#090d16]">
                  F
                </span>
                <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-slate-100 to-slate-400 bg-clip-text text-transparent">
                  FINN<span className="text-cyan-400 font-semibold">MATE</span>
                </span>
              </Link>

              {/* Navigation Links */}
              <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-300">
                <Link href="/dashboard" className="px-3 py-2 rounded-md hover:text-cyan-400 hover:bg-slate-800/40 transition">
                  Terminal
                </Link>
                <Link href="/screener" className="px-3 py-2 rounded-md hover:text-cyan-400 hover:bg-slate-800/40 transition">
                  AI Screener
                </Link>
                <Link href="/portfolio" className="px-3 py-2 rounded-md hover:text-cyan-400 hover:bg-slate-800/40 transition">
                  Portfolio Co-Pilot
                </Link>
                <Link href="/watchlist" className="px-3 py-2 rounded-md hover:text-cyan-400 hover:bg-slate-800/40 transition">
                  Watchlists
                </Link>
                <Link href="/reports" className="px-3 py-2 rounded-md hover:text-cyan-400 hover:bg-slate-800/40 transition">
                  Research Reports
                </Link>
              </nav>
            </div>

            {/* Simulated User Profile Header */}
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-xs text-slate-400">Institutional Plan</span>
                <span className="text-xs font-semibold text-cyan-400">investor@finnmate.ai</span>
              </div>
              <div className="h-9 w-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-cyan-400 cursor-pointer hover:border-cyan-400 transition">
                EI
              </div>
            </div>
          </div>
        </header>

        {/* Main Content wrapper */}
        <main className="flex-grow flex flex-col pt-16">
          {children}
        </main>

        {/* Footer */}
        <footer className="w-full border-t border-slate-900 bg-[#05070c] py-8 mt-auto text-slate-500">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm">
              <span className="h-6 w-6 rounded bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-bold text-xs text-[#090d16]">
                F
              </span>
              <span>© {new Date().getFullYear()} Finnmate. Inc. Virtual Equity Research Firm.</span>
            </div>
            <div className="flex gap-6 text-xs hover:text-slate-400 transition">
              <Link href="/" className="hover:text-cyan-400">Disclaimer</Link>
              <Link href="/" className="hover:text-cyan-400">Terms of Use</Link>
              <Link href="/" className="hover:text-cyan-400">Privacy Policy</Link>
              <Link href="/" className="hover:text-cyan-400 font-semibold text-slate-400">Bloomberg API Feed v1.2</Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
