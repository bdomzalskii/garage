import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { 
  List, CalendarDays, Car, Ban, CheckCircle, Clock, AlertTriangle 
} from 'lucide-react';
import clsx from 'clsx';

// Configuration API
const API_URL = 'http://localhost:8000/api';

export default function BookingPage() {
  const [clientMode, setClientMode] = useState('list'); // list, visual
  
  // États de réservation
  const [isSubscriber, setIsSubscriber] = useState(false);
  const [simulateFull, setSimulateFull] = useState(false);
  const [selectedLiftId, setSelectedLiftId] = useState(null);
  const [bookingDate, setBookingDate] = useState('2026-01-24'); // Date par défaut avec données
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  // Données
  const [lifts, setLifts] = useState([]);
  const [reservations, setReservations] = useState([]); // Pour le mode visuel
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialisation : Charger un user par défaut (pour la démo) et les ponts initiaux
  useEffect(() => {
    const init = async () => {
        try {
            // Get mock user
            const users = await axios.get(`${API_URL}/users`);
            const usersList = users.data['hydra:member'] || users.data.member || [];
            if (usersList.length > 0) {
                // Prefer client@test.com if exists, else first one
                const client = usersList.find(u => u.email === 'client@test.com') || usersList[0];
                setCurrentUser(client);
                setIsSubscriber(client.isSubscriber);
            }
            // Load initial lifts
            await fetchLifts();
        } catch (e) {
            console.error("Init error", e);
        }
    };
    init();
  }, []);

  // Calculs de durée et prix
  const durationDetails = useMemo(() => {
    if (!startTime || !endTime) return { hours: 0, minutes: 0, totalMin: 0 };
    
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    
    let diffMin = (endH * 60 + endM) - (startH * 60 + startM);
    if (diffMin <= 0) return { hours: 0, minutes: 0, totalMin: 0 };

    const hours = Math.floor(diffMin / 60);
    const minutes = diffMin % 60;
    
    return { hours, minutes, totalMin: diffMin };
  }, [startTime, endTime]);

  const isValidDuration = durationDetails.totalMin > 0;
  const isDurationMultiple30 = durationDetails.totalMin % 30 === 0;

  const totalPrice = useMemo(() => {
    const prices = isSubscriber ? { hour: 17, half: 10 } : { hour: 20, half: 12 };
    const { totalMin } = durationDetails;
    
    const hours = Math.floor(totalMin / 60);
    const remainingMin = totalMin % 60;
    const halfBlocks = Math.floor(remainingMin / 30);

    return (hours * prices.hour) + (halfBlocks * prices.half);
  }, [durationDetails, isSubscriber]);


  // Effet pour recharger les ponts dispo quand les paramètres changent (Mode Liste)
  useEffect(() => {
    if (clientMode === 'list') {
        fetchLifts();
    }
  }, [bookingDate, startTime, endTime, isValidDuration, isDurationMultiple30, clientMode]);

  // Effet pour charger les réservations (Mode Visuel)
  useEffect(() => {
      if (clientMode === 'visual') {
          fetchReservations();
          // On veut aussi la liste de TOUS les ponts pour le planning, pas juste les dispos
          fetchAllLifts(); 
      }
  }, [bookingDate, clientMode]);

  const fetchLifts = async () => {
    setLoading(true);
    try {
      // Si on a un créneau valide, on cherche les dispos
      if (isValidDuration && isDurationMultiple30 && startTime && endTime && bookingDate) {
          const startIso = `${bookingDate}T${startTime}:00`;
          const endIso = `${bookingDate}T${endTime}:00`;
          
          const response = await axios.get(`${API_URL}/lifts/available?startAt=${startIso}&endAt=${endIso}`);
          setLifts(response.data['hydra:member'] || response.data.member || response.data || []);
      } else {
          // Sinon on affiche tout (ou rien, mais tout c'est mieux pour l'UX "voir ce qu'il y a")
          await fetchAllLifts();
      }
    } catch (error) {
      console.error("Erreur de chargement des ponts", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAllLifts = async () => {
    setLoading(true);
    try {
        const response = await axios.get(`${API_URL}/lifts`);
        setLifts(response.data['hydra:member'] || response.data.member || []);
    } catch (e) {
        console.error("Erreur chargement tous les ponts", e);
    } finally {
        setLoading(false);
    }
  }

  const fetchReservations = async () => {
      // Get reservations for the selected day
      const startOfDay = `${bookingDate}T00:00:00`;
      const endOfDay = `${bookingDate}T23:59:59`;
      
      try {
          const response = await axios.get(`${API_URL}/reservations?startAt[after]=${startOfDay}&startAt[before]=${endOfDay}`);
          setReservations(response.data['hydra:member'] || response.data.member || []);
      } catch (e) {
          console.error("Erreur chargement réservations", e);
      }
  }

  const handleBooking = async () => {
      if (!currentUser || !selectedLiftId) return;
      if (!isValidDuration || !isDurationMultiple30) {
          alert("La durée doit être un multiple de 30 minutes.");
          return;
      }
      if (!confirm(`Confirmer la réservation pour ${totalPrice}€ ?`)) return;

      try {
          const payload = {
              startAt: `${bookingDate}T${startTime}:00`,
              endAt: `${bookingDate}T${endTime}:00`,
              totalPrice: totalPrice.toString(),
              lift: `/api/lifts/${selectedLiftId}`,
              user: currentUser['@id']
          };

          await axios.post(`${API_URL}/reservations`, payload);
          alert("Réservation confirmée !");
          
          setSelectedLiftId(null);
          if (clientMode === 'visual') fetchReservations();
          else fetchLifts();

      } catch (e) {
          console.error(e);
          alert("Erreur lors de la réservation : " + (e.response?.data?.detail || e.message));
      }
  };


  // Génération des créneaux horaires
  const timeSlots = useMemo(() => {
    let slots = [];
    for (let h = 8; h <= 19; h++) {
      slots.push(`${h < 10 ? '0'+h : h}:00`);
      slots.push(`${h < 10 ? '0'+h : h}:15`);
      slots.push(`${h < 10 ? '0'+h : h}:30`);
      slots.push(`${h < 10 ? '0'+h : h}:45`);
    }
    slots.push('20:00');
    return slots;
  }, []);

  const handleVisualClick = (e, liftId) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;
    
    // 12h day (8h to 20h) = 720 minutes
    const TOTAL_MINUTES = 12 * 60; 
    const pct = x / width;
    const clickMinuteRaw = pct * TOTAL_MINUTES;

    // Get reservations for this lift to calculate gaps
    const liftResas = reservations
        .filter(r => {
            const rLiftId = typeof r.lift === 'object' ? r.lift.id : parseInt(r.lift.split('/').pop());
            return rLiftId === liftId;
        })
        .map(r => {
            const s = new Date(r.startAt);
            const e = new Date(r.endAt);
            // Convert to minutes relative to 8:00 using UTC to avoid timezone shift
            const sMin = (s.getUTCHours() * 60 + s.getUTCMinutes()) - (8 * 60);
            const eMin = (e.getUTCHours() * 60 + e.getUTCMinutes()) - (8 * 60);
            return { start: Math.max(0, sMin), end: Math.min(TOTAL_MINUTES, eMin) };
        })
        .sort((a, b) => a.start - b.start);

    let gapStart = 0;
    let gapEnd = TOTAL_MINUTES;

    // Find the gap where the user clicked
    for (const res of liftResas) {
        if (clickMinuteRaw >= res.end) {
            // Click is after this reservation -> gap starts at least here
            gapStart = Math.max(gapStart, res.end);
        } else if (clickMinuteRaw < res.start) {
            // Click is before this reservation -> this is the ceiling
            gapEnd = Math.min(gapEnd, res.start);
            break; // Found the upper bound, stop
        } else {
             // Clicked INSIDE a reservation (should be UI blocked, but safety check)
             return;
        }
    }

    // Helper to format minutes from 8:00 to HH:mm
    const formatTime = (minFrom8) => {
        // Round to nearest 15 for cleanliness if needed, but gap boundaries are exact from API
        // Let's round boundaries to 15m to fit slots unless it cuts available time too much
        // Actually for "Start", ceil to next 15? For "End", floor?
        // Let's keep it exact from the gap logic, but then round to nearest slot for the dropdowns
        
        let absMin = minFrom8 + (8 * 60);
        
        // Rounding logic: Start rounds UP to 15, End rounds DOWN to 15? 
        // No, if we want the "full zone", we just take the exact times, 
        // but the Select inputs only support 15m steps.
        // Let's round to nearest 15m.
        absMin = Math.round(absMin / 15) * 15;

        const h = Math.floor(absMin / 60);
        const m = absMin % 60;
        return `${h < 10 ? '0'+h : h}:${m < 10 ? '0'+m : m}`;
    };

    setStartTime(formatTime(gapStart));
    setEndTime(formatTime(gapEnd));
    setSelectedLiftId(liftId);
  };

  // Helper to render the blue selection box
  const renderSelectionOverlay = () => {
      if (!startTime || !endTime) return null;
      
      const [sh, sm] = startTime.split(':').map(Number);
      const [eh, em] = endTime.split(':').map(Number);
      
      const startMin = (sh * 60 + sm) - (8 * 60);
      const endMin = (eh * 60 + em) - (8 * 60);
      const duration = endMin - startMin;
      
      if (duration <= 0) return null;
      
      const totalDayMin = 12 * 60;
      const leftPct = (startMin / totalDayMin) * 100;
      const widthPct = (duration / totalDayMin) * 100;

      return (
            <div 
            className="absolute top-0 bottom-0 border-x-2 border-blue-600 z-30 pointer-events-none transition-all duration-300"
            style={{ 
                left: `${leftPct}%`, 
                width: `${widthPct}%`,
                backgroundColor: 'rgba(37, 99, 235, 0.15)' // Bleu translucide (25/100/235)
            }}
            >
            </div>
      );
  };

  // Helper to render occupied blocks in visual mode
  const renderOccupiedBlocks = (liftId) => {
      const liftResas = reservations.filter(r => {
          const rLiftId = typeof r.lift === 'object' ? r.lift.id : parseInt(r.lift.split('/').pop());
          return rLiftId === liftId;
      });
      
      return liftResas.map(resa => {
          const start = new Date(resa.startAt);
          const end = new Date(resa.endAt);
          
          // Use UTC to avoid browser timezone shift (assuming API sends desired visual time as UTC)
          // Relative to 8:00 (480 min)
          const startTotalMin = start.getUTCHours() * 60 + start.getUTCMinutes();
          const endTotalMin = end.getUTCHours() * 60 + end.getUTCMinutes();

          const diffStart = startTotalMin - (8 * 60); // minutes from 8am
          const duration = endTotalMin - startTotalMin; // duration in min
          
          const totalDayMin = 12 * 60;
          
          const leftPct = (diffStart / totalDayMin) * 100;
          const widthPct = (duration / totalDayMin) * 100;

          return (
             <div 
                key={resa.id}
                onClick={(e) => {
                    e.stopPropagation();
                    alert("Ce créneau est déjà occupé.");
                }}
                title={`Occupé : ${start.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - ${end.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`}
                className="absolute top-0 bottom-0 bg-red-500 border-l border-red-700 flex items-center justify-center text-[10px] text-white font-bold z-10 cursor-not-allowed overflow-hidden whitespace-nowrap opacity-90"
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
             >
                Occupé
             </div>
          );
      });
  };

  return (
    <div className="container mx-auto p-4 max-w-7xl mt-4">
      <h1 className="text-3xl font-bold text-gray-800 mb-6 px-2">Réserver un atelier</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Sidebar Gauche */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-xl shadow-lg p-5 sticky top-24">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center">
              <span className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs mr-2">1</span>
              Paramètres
            </h2>
            
            {currentUser && (
                <div className="mb-4 text-xs bg-gray-50 p-2 rounded">
                    Connecté en tant que : <br/>
                    <strong>{currentUser.email}</strong>
                    {currentUser.isSubscriber && <span className="text-green-600 ml-1">(Abonné)</span>}
                </div>
            )}

            <div className="mb-4 space-y-2 text-xs">
              <label className="flex items-center space-x-2 cursor-pointer p-2 bg-gray-50 rounded hover:bg-gray-100">
                <input type="checkbox" checked={isSubscriber} onChange={(e) => setIsSubscriber(e.target.checked)} className="rounded text-blue-600" />
                <span>Tarif Abonné (-15%)</span>
              </label>
              <label className="flex items-center space-x-2 cursor-pointer p-2 bg-red-50 rounded text-red-600 hover:bg-red-100">
                <input type="checkbox" checked={simulateFull} onChange={(e) => setSimulateFull(e.target.checked)} className="rounded text-red-500" />
                <span>(Dev: Tout Complet)</span>
              </label>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
                <input 
                  type="date" 
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full border-gray-300 rounded shadow-sm focus:ring-blue-500 p-2 border text-sm" 
                />
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Début</label>
                  <select 
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full border-gray-300 rounded shadow-sm p-2 border text-sm bg-white"
                  >
                    <option value="" disabled>--:--</option>
                    {timeSlots.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Fin</label>
                  <select 
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full border-gray-300 rounded shadow-sm p-2 border text-sm bg-white"
                  >
                    <option value="" disabled>--:--</option>
                    {timeSlots.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {startTime && endTime && (
                <>
                  {isValidDuration && isDurationMultiple30 ? (
                    <div className="bg-blue-50 rounded p-3 border border-blue-100 animate-fade-in">
                      <p className="text-xs text-blue-600 font-bold uppercase">Total</p>
                      <p className="text-2xl font-bold text-blue-700">{totalPrice}€</p>
                      <p className="text-xs text-gray-500">{durationDetails.hours}h{durationDetails.minutes > 0 ? durationDetails.minutes : ''}</p>
                    </div>
                  ) : isValidDuration && !isDurationMultiple30 ? (
                      <div className="bg-orange-50 p-3 rounded border border-orange-200 text-xs text-orange-800 flex items-start gap-2">
                        <AlertTriangle size={14} className="mt-0.5" />
                        <span>La durée doit être un multiple de 30 min. (Actuel: {durationDetails.hours}h{durationDetails.minutes})</span>
                    </div>
                  ) : (
                    <div className="bg-red-50 p-3 rounded border border-red-200 text-xs text-red-800">
                      Heure de fin invalide.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Contenu Principal */}
        <div className="lg:col-span-9">
          {/* Onglets */}
          <div className="flex space-x-1 bg-white p-1 rounded-lg shadow-sm w-fit mb-4">
            <button 
              onClick={() => setClientMode('list')}
              className={clsx("px-4 py-2 rounded-md text-sm transition flex items-center gap-2", clientMode === 'list' ? 'bg-blue-100 text-blue-700 font-bold' : 'text-gray-500 hover:bg-gray-50')}
            >
              <List size={16} /> Résultats Liste
            </button>
            <button 
              onClick={() => setClientMode('visual')}
              className={clsx("px-4 py-2 rounded-md text-sm transition flex items-center gap-2", clientMode === 'visual' ? 'bg-blue-100 text-blue-700 font-bold' : 'text-gray-500 hover:bg-gray-50')}
            >
              <CalendarDays size={16} /> Vue Planning
            </button>
          </div>

          {/* Mode LISTE */}
          {clientMode === 'list' && (
            <>
              {(!isValidDuration || !isDurationMultiple30) ? (
                <div className="bg-white rounded-xl border-2 border-dashed border-gray-200 p-12 text-center text-gray-400 flex flex-col items-center">
                  <Clock size={48} className="mb-3 text-gray-300" />
                  <p>Sélectionnez vos horaires (durée multiple de 30min) pour voir les ponts.</p>
                </div>
              ) : (
                <>
                  {!simulateFull ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {loading ? <p>Chargement des ponts...</p> : lifts.length === 0 ? (
                           <div className="col-span-2 bg-red-50 p-6 rounded-xl border border-red-100 text-center text-red-800">
                               <Ban className="mx-auto mb-2" />
                               Aucun pont disponible pour ce créneau.
                           </div> 
                        ) : lifts.map(lift => (
                          <div 
                            key={lift.id}
                            onClick={() => setSelectedLiftId(lift.id)}
                            className={clsx(
                              "bg-white border rounded-xl p-4 hover:shadow-lg transition cursor-pointer relative group flex items-center",
                              selectedLiftId === lift.id ? "ring-2 ring-green-500 bg-green-50 border-green-500" : "border-gray-200"
                            )}
                          >
                            <div className={clsx("p-3 rounded-full mr-4 transition-colors duration-300", selectedLiftId === lift.id ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600 group-hover:bg-blue-600 group-hover:text-white")}>
                              <Car size={24} />
                            </div>
                            <div>
                              <h3 className="font-bold text-gray-900">{lift.name}</h3>
                              <p className="text-xs text-gray-500">{lift.type === '2_COLUMN' ? '2 Colonnes' : lift.type === '4_COLUMN' ? '4 Colonnes' : lift.type}</p>
                            </div>
                            <div className="ml-auto">
                                {selectedLiftId === lift.id ? (
                                  <span className="text-green-600 font-bold text-sm flex items-center gap-1"><CheckCircle size={16} /> Sélectionné</span>
                                ) : (
                                  <span className="text-gray-300 group-hover:text-blue-500 text-sm">Choisir</span>
                                )}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="bg-white rounded-xl shadow p-6 border-l-4 border-red-500">
                        <h3 className="font-bold text-red-600 mb-2 flex items-center gap-2"><Ban size={20} /> Complet pour ce créneau (Simulé)</h3>
                        <p className="text-sm text-gray-600 mb-4">Aucun pont n'est libre pour <strong>{durationDetails.hours}h{durationDetails.minutes > 0 ? durationDetails.minutes : ''}</strong>.</p>
                    </div>
                  )}

                  {selectedLiftId && !simulateFull && lifts.length > 0 && (
                    <div className="mt-6">
                        <button 
                          onClick={handleBooking}
                          className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg shadow-lg transition transform hover:-translate-y-1 flex justify-center items-center gap-2"
                        >
                          Confirmer la réservation <span className="bg-green-800 text-xs py-1 px-2 rounded ml-2">{totalPrice}€</span>
                        </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Mode VISUEL */}
          {clientMode === 'visual' && (
            <div className="bg-white rounded-xl shadow-lg p-4 overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-gray-700">Disponibilités du jour</h3>
                  <div className="flex text-xs space-x-3">
                      <span className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 border border-green-700 rounded"></div> Libre</span>
                      <span className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 border border-red-700 rounded"></div> Occupé</span>
                      <span className="flex items-center gap-1"><div className="w-3 h-3 bg-gray-400 border border-gray-600 rounded"></div> Maintenance</span>
                  </div>
                </div>
                
                <div className="overflow-x-auto timeline-scroll pb-2">
                  <div className="min-w-[800px] relative">
                    {/* Header Heures */}
                    <div className="flex ml-24 border-b pb-2">
                        {[...Array(12)].map((_, i) => (
                          <div key={i} className="flex-1 text-xs text-gray-400 border-l pl-1">{i + 8}h</div>
                        ))}
                    </div>

                    {/* Lignes Ponts */}
                    {loading ? (
                        <div className="py-20 text-center text-gray-400">Chargement du planning...</div>
                    ) : lifts.map(lift => (
                      <div key={lift.id} className="flex items-center h-16 border-b hover:bg-gray-50 relative group">
                          <div className="w-24 flex-shrink-0 text-xs font-bold text-gray-600 pr-2 text-right">
                            {lift.name}
                            <div className="font-normal text-gray-400 text-[10px]">{lift.type === '2_COLUMN' ? '2 col' : '4 col'}</div>
                          </div>
                          
                          <div 
                            onClick={(e) => handleVisualClick(e, lift.id)}
                            className={clsx(
                                "flex-grow h-10 mx-1 rounded relative cursor-pointer border transition",
                                selectedLiftId === lift.id ? "bg-green-100 border-green-500 ring-1 ring-green-500" : "bg-green-500 border-green-600 hover:bg-green-400"
                            )}
                          >
                            {/* Grid lines */}
                            <div className="absolute inset-0 flex pointer-events-none">
                                {[...Array(12)].map((_, i) => <div key={i} className="flex-1 border-r border-white/20"></div>)}
                            </div>
                            
                            {/* Maintenance Overlay */}
                            {lift.isUnderMaintenance && (
                                <div 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        alert("Ce pont est en maintenance.");
                                    }}
                                    className="absolute inset-0 bg-gray-400 border-l-2 border-gray-600 flex items-center justify-center text-[10px] text-white font-bold z-20 cursor-not-allowed opacity-90"
                                >
                                    <Ban size={12} className="mr-1" /> Maintenance
                                </div>
                            )}

                            {/* Occupied Blocks */}
                            {renderOccupiedBlocks(lift.id)}

                            {/* Selection Overlay (Blue Box) */}
                            {renderSelectionOverlay()}

                          </div>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-2 italic text-center">Cliquez sur une zone verte pour sélectionner un créneau de 1h.</p>
                
                 {selectedLiftId && (
                    <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center justify-between animate-fade-in">
                         <div>
                            <p className="text-sm font-bold text-green-800">Sélection : {lifts.find(l => l.id === selectedLiftId)?.name}</p>
                            <p className="text-xs text-green-600">{startTime} à {endTime} ({durationDetails.hours}h) — {totalPrice}€</p>
                         </div>
                         <button 
                          onClick={handleBooking}
                          className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg shadow transition transform hover:scale-105"
                        >
                          Confirmer la réservation
                        </button>
                    </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}