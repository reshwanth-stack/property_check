import React, { useState } from 'react';
import { Home, Menu, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type ActiveView = 'workspace' | 'dashboard' | 'sample' | 'settings';

interface NavbarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView, sectionId?: string) => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeView, onNavigate, onOpenAuth }) => {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (view: ActiveView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#e5dfd3] bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <button onClick={() => go('workspace')} className="flex items-center gap-2.5 text-left">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy text-gold-light shadow-sm">
            <Home className="h-5 w-5" />
          </span>
          <div>
            <div className="font-serif text-lg font-bold tracking-tight text-navy">
              HomeCheck <span className="text-gold">AI</span>
            </div>
            <div className="-mt-1 text-[10px] font-medium uppercase tracking-widest text-slatebg">
              Condition Drafting Tool
            </div>
          </div>
        </button>

        <nav className="hidden items-center gap-5 md:flex">
          <button onClick={() => go('workspace', 'features')} className="text-sm font-medium text-slatebg transition hover:text-navy">
            Features
          </button>
          <button onClick={() => go('workspace', 'how-it-works')} className="text-sm font-medium text-slatebg transition hover:text-navy">
            How It Works
          </button>
          <button onClick={() => go('workspace', 'report-tool')} className="text-sm font-medium text-slatebg transition hover:text-navy">
            Report Tool
          </button>
          <button
            onClick={() => go('sample')}
            className={`text-sm font-medium transition ${activeView === 'sample' ? 'text-gold-dark font-semibold' : 'text-slatebg hover:text-navy'}`}
          >
            Sample Report
          </button>
          <button
            onClick={() => go('dashboard')}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              activeView === 'dashboard' ? 'bg-navy text-white' : 'border border-[#d6cfc2] bg-white text-navy hover:bg-white/80'
            }`}
          >
            Dashboard
          </button>
          <button
            onClick={() => go('settings')}
            className={`text-sm font-medium transition ${activeView === 'settings' ? 'text-gold-dark font-semibold' : 'text-slatebg hover:text-navy'}`}
          >
            Setup
          </button>
          <button
            onClick={onOpenAuth}
            className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-light"
          >
            <User className="h-4 w-4 text-gold-light" />
            {user ? user.full_name.split(' ')[0] : 'Account'}
          </button>
        </nav>

        <button onClick={() => setMobileOpen((v) => !v)} className="rounded-lg border border-[#d6cfc2] p-2 text-navy md:hidden" aria-label="Toggle Menu">
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#e5dfd3] bg-white px-4 py-3 shadow-lg md:hidden">
          <div className="flex flex-col gap-2">
            <button onClick={() => go('workspace', 'features')} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-navy">Features</button>
            <button onClick={() => go('workspace', 'how-it-works')} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-navy">How It Works</button>
            <button onClick={() => go('workspace', 'report-tool')} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-navy">Report Tool</button>
            <button onClick={() => go('sample')} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-navy">Sample Report</button>
            <button onClick={() => go('dashboard')} className="rounded-lg px-3 py-2 text-left text-sm font-semibold text-navy">Dashboard</button>
            <button onClick={() => go('settings')} className="rounded-lg px-3 py-2 text-left text-sm font-medium text-navy">Setup Status</button>
            <button onClick={() => { setMobileOpen(false); onOpenAuth(); }} className="rounded-full bg-navy px-4 py-2 text-center text-sm font-semibold text-white">
              {user ? `Account (${user.full_name})` : 'Sign In / Account'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
