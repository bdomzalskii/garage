import { Outlet, Link, useLocation } from 'react-router-dom';
import { Wrench, User, Menu, X } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';

export default function Layout() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <div className="min-h-screen flex flex-col font-sans bg-gray-50">
      {/* Navigation Bar */}
      <nav className="bg-gray-900 text-white shadow-lg sticky top-0 z-50">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center h-16">
            
            {/* Logo */}
            <Link to="/" className="font-bold text-xl flex items-center gap-2 hover:text-yellow-400 transition">
              <div className="bg-yellow-500 text-gray-900 p-1.5 rounded-lg">
                <Wrench size={20} />
              </div>
              <span className="hidden sm:inline">Garage Manager</span>
            </Link>

            {/* Desktop Menu */}
            <div className="hidden md:flex space-x-8 text-sm font-medium">
              <Link to="/" className={clsx("hover:text-yellow-400 transition", isActive('/') && "text-yellow-400")}>
                Accueil
              </Link>
              <Link to="/services" className={clsx("hover:text-yellow-400 transition", isActive('/services') && "text-yellow-400")}>
                Le Concept & Tarifs
              </Link>
              <Link to="/reservation" className={clsx("hover:text-yellow-400 transition", isActive('/reservation') && "text-yellow-400")}>
                Réserver un pont
              </Link>
              <Link to="/contact" className={clsx("hover:text-yellow-400 transition", isActive('/contact') && "text-yellow-400")}>
                Nous trouver
              </Link>
            </div>

            {/* Auth / Mobile Toggle */}
            <div className="flex items-center gap-4">
              <Link to="/login" className="hidden md:flex items-center gap-2 bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-full text-sm transition border border-gray-700">
                <User size={16} />
                <span>Espace Client</span>
              </Link>
              
              <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden p-2 text-gray-400 hover:text-white">
                {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden bg-gray-800 border-t border-gray-700">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              <Link to="/" className="block px-3 py-2 rounded-md hover:bg-gray-700">Accueil</Link>
              <Link to="/reservation" className="block px-3 py-2 rounded-md hover:bg-gray-700 text-yellow-400 font-bold">Réserver</Link>
              <Link to="/login" className="block px-3 py-2 rounded-md hover:bg-gray-700">Connexion</Link>
            </div>
          </div>
        )}
      </nav>

      {/* Contenu de la page active */}
      <main className="flex-grow">
        <Outlet />
      </main>

      {/* Footer Simple */}
      <footer className="bg-gray-900 text-gray-400 py-8 mt-auto">
        <div className="container mx-auto px-4 text-center text-sm">
          <p>&copy; {new Date().getFullYear()} Mon Self Garage. Tous droits réservés.</p>
        </div>
      </footer>
    </div>
  );
}
