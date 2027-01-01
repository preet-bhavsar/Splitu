import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, Button } from '@/components/ui';

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0F172A]">
      {/* Minimal Top Navigation */}
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="shrink-0">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="rounded-lg text-[#0F172A]">
                Login
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm" className="rounded-lg bg-emerald-600 shadow-sm hover:bg-emerald-700">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Minimal Content */}
      <main className="flex flex-1 items-center justify-center px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-xl text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl sm:leading-[1.12]">
            Split expenses. Stay friends.
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-slate-500 sm:text-lg">
            Manage shared expenses, track balances and settle up easily.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/signup" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="w-full rounded-lg bg-emerald-600 px-7 shadow-sm hover:bg-emerald-700 sm:w-auto"
              >
                Get Started
              </Button>
            </Link>
            <Link to="/login" className="w-full sm:w-auto">
              <Button
                variant="outline"
                size="lg"
                className="w-full rounded-lg border-slate-200 px-7 text-[#0F172A] shadow-sm hover:bg-slate-50 sm:w-auto"
              >
                Login
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
