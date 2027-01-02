import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo, Button } from '@/components/ui';

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0B0D] text-white">
      {/* Minimal Top Navigation */}
      <header className="border-b border-[#303034] bg-[#0B0B0D]/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="shrink-0">
            <BrandLogo size="md" />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm" className="rounded-lg">
                Login
              </Button>
            </Link>
            <Link to="/signup">
              <Button size="sm" className="rounded-lg">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Minimal Content */}
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-20 sm:px-6 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF7A00]/[0.07] blur-3xl"
        />
        <div className="relative mx-auto max-w-xl text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
            Split smart.{' '}
            <span className="bg-gradient-to-r from-[#FF7A00] to-[#F04438] bg-clip-text text-transparent">
              Pay together.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
            Manage shared expenses, track balances, and settle up effortlessly with Paymigo.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/signup" className="w-full sm:w-auto">
              <Button size="lg" className="w-full px-8 sm:w-auto">
                Get Started
              </Button>
            </Link>
            <Link to="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="lg" className="w-full px-8 sm:w-auto">
                Login
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
