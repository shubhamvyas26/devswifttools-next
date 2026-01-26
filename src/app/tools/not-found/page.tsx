'use client';

import React from 'react';
import Link from 'next/link';
import { Home, ArrowLeft, LifeBuoy } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] flex items-center justify-center p-6  overflow-hidden">
      {/* Background Decorative Glows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-[100px]" />
      </div>

      <div className="relative max-w-4xl w-full grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        
        {/* Section 1: Illustration (Now first in DOM/Order for mobile) */}
        <div className="flex justify-center order-1">
          <svg
            viewBox="0 0 500 500"
            className="w-full max-w-95 lg:max-w-112.5 drop-shadow-2xl"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Shadow stays at the bottom of the SVG frame */}
            <ellipse cx="250" cy="420" rx="100" ry="12" fill="currentColor" className="text-slate-200 dark:text-slate-800/40" />
            
            {/* Character shifted higher in the Y-axis (y=60 instead of 100) */}
            <g className="animate-bounce" style={{ animationDuration: '4s' }}>
              {/* Main 404 Body */}
              <rect x="100" y="60" width="300" height="280" rx="40" className="fill-indigo-600 shadow-xl" />
              <rect x="130" y="90" width="240" height="180" rx="20" className="fill-indigo-500/30" />
              
              {/* 404 Text */}
              <text 
                x="250" 
                y="205" 
                textAnchor="middle" 
                className="fill-white font-black text-8xl tracking-tighter select-none"
              >
                404
              </text>
              
              {/* Antennas / Details at the top */}
              <circle cx="150" cy="60" r="15" className="fill-indigo-400" />
              <circle cx="350" cy="60" r="15" className="fill-indigo-400" />
              <path d="M220 300 Q250 320 280 300" stroke="white" strokeWidth="8" strokeLinecap="round" fill="none" opacity="0.6" />
            </g>

            {/* Orbiting particles */}
            <circle cx="420" cy="100" r="6" className="fill-indigo-300 animate-pulse" />
            <rect x="60" y="200" width="12" height="12" rx="2" className="fill-purple-400 rotate-45 animate-pulse" style={{ animationDelay: '1.5s' }} />
            <circle cx="440" cy="300" r="4" className="fill-indigo-400 animate-pulse" style={{ animationDelay: '0.5s' }} />
          </svg>
        </div>

        {/* Section 2: Content & Navigation (Second in order for mobile) */}
        <div className="text-center lg:text-left space-y-8 order-2">
          <div className="space-y-4">
            <h2 className="text-indigo-600 dark:text-indigo-400 font-bold tracking-widest uppercase text-xs sm:text-sm">
              Lost in Space
            </h2>
            <h1 className="text-4xl md:text-6xl font-extrabold text-slate-900 dark:text-white leading-tight">
              Page Not <br />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 to-purple-500">
                Found.
              </span>
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-base md:text-lg max-w-md mx-auto lg:mx-0">
              The page you are looking for has been moved to a different galaxy or never existed in this dimension.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
            <Link
                href="/"
              className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/40 active:scale-95"
            >
              <Home size={20} />
              Return Home
            </Link>
            
            <button
              onClick={() => window.history.back()}
              className="px-8 py-4 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all active:scale-95"
            >
              <ArrowLeft size={20} />
              Go Back
            </button>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-6">
            <a href="/support" className="text-xs sm:text-sm font-medium text-slate-400 hover:text-indigo-500 flex items-center gap-2 transition-colors">
              <LifeBuoy size={16} /> Contact Support
            </a>
            <span className="hidden sm:block w-1 h-1 bg-slate-300 dark:bg-slate-700 rounded-full" />
            <p className="text-xs sm:text-sm font-medium text-slate-400">
              System: <span className="text-emerald-500 uppercase tracking-tighter">Healthy</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}