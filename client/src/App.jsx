import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="reservation" element={<BookingPage />} />
          
          {/* Placeholders pour les autres pages */}
          <Route path="services" element={<div className="p-10 text-center">Page Services & Tarifs (À venir)</div>} />
          <Route path="contact" element={<div className="p-10 text-center">Page Contact (À venir)</div>} />
          <Route path="login" element={<div className="p-10 text-center">Page Connexion (À venir)</div>} />
          <Route path="*" element={<div className="p-10 text-center">404 - Page non trouvée</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
