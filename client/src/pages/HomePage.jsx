import { Link } from 'react-router-dom';
import { Wrench, Clock, Euro, CheckCircle } from 'lucide-react';

export default function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <div className="bg-gradient-to-br from-gray-900 to-blue-900 text-white py-20 px-4">
        <div className="container mx-auto max-w-6xl flex flex-col md:flex-row items-center gap-12">
          <div className="md:w-1/2 space-y-6">
            <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
              Réparez votre auto <br/>
              <span className="text-yellow-400">comme un pro.</span>
            </h1>
            <p className="text-lg text-gray-300">
              Louez un pont élévateur et tout l'outillage professionnel à l'heure. 
              Faites des économies sur votre entretien auto dans un espace sécurisé et convivial.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link to="/reservation" className="bg-yellow-500 hover:bg-yellow-400 text-gray-900 font-bold py-3 px-8 rounded-lg shadow-lg text-center transition transform hover:-translate-y-1">
                Réserver un pont
              </Link>
              <Link to="/services" className="bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white font-semibold py-3 px-8 rounded-lg text-center transition">
                Voir les tarifs
              </Link>
            </div>
          </div>
          <div className="md:w-1/2">
             {/* Placeholder Image */}
             <div className="bg-gray-800 rounded-xl overflow-hidden shadow-2xl border-4 border-gray-700 aspect-video flex items-center justify-center relative group">
                <Wrench size={64} className="text-gray-600 group-hover:text-yellow-500 transition duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-gray-900 to-transparent opacity-60"></div>
                <span className="absolute bottom-4 left-4 font-bold text-xl">Atelier Tout Équipé</span>
             </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="py-16 bg-white">
        <div className="container mx-auto px-4 max-w-6xl">
          <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">Pourquoi venir chez nous ?</h2>
          
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard 
              icon={<Euro className="text-green-500" size={32} />}
              title="Économique"
              desc="Jusqu'à 60% moins cher qu'en concession. Vous ne payez que le temps passé."
            />
            <FeatureCard 
              icon={<Wrench className="text-blue-500" size={32} />}
              title="Outillage Pro"
              desc="Ponts 2 et 4 colonnes, servantes complètes, presse hydraulique, chèvre..."
            />
            <FeatureCard 
              icon={<Clock className="text-yellow-500" size={32} />}
              title="Flexible"
              desc="Ouvert 6j/7. Réservez en ligne vos créneaux à l'avance ou à la dernière minute."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, desc }) {
  return (
    <div className="bg-gray-50 p-6 rounded-xl border border-gray-100 hover:shadow-md transition text-center">
      <div className="bg-white w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600">{desc}</p>
    </div>
  );
}
