
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Search, 
  FileText, 
  LayoutDashboard, 
  RefreshCw,
  Printer,
  Calendar,
  Menu,
  X,
  Upload,
  History,
  Trash2,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Terminal,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  BarChart3,
  GripVertical,
  Filter,
  Check,
  ChevronRight,
  Clock,
  BookOpen,
  Info,
  ArrowLeftRight
} from 'lucide-react';
import DashboardCard from './components/DashboardCard';
import EvolutionView from './components/EvolutionView';
import ClientExecutionView from './components/ClientExecutionView';
import VariationsView from './components/VariationsView';
import ChatBot from './components/ChatBot';
import { ExcelData, TableSection } from './types';
import { saveData, getAllSessions, deleteSession, clearAllData, getLastSessionId, setLastSessionId } from './services/persistence';
import { parseExcelFile } from './services/excelParser';
import { logger } from './services/logger';

type ViewType = 'dashboard' | 'evolution' | 'execution' | 'variations';

const App: React.FC = () => {
  const [excelData, setExcelData] = useState<ExcelData | null>(null);
  const [sessions, setSessions] = useState<ExcelData[]>([]);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDateFilterOpen, setIsDateFilterOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [appLogs, setAppLogs] = useState<any[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [customDashboardOrder, setCustomDashboardOrder] = useState<string[]>([]);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const dateFilterRef = useRef<HTMLDivElement>(null);

  // Use a ref to always have the latest excelData for deletions
  const excelDataRef = useRef<ExcelData | null>(null);
  useEffect(() => {
    excelDataRef.current = excelData;
  }, [excelData]);

  useEffect(() => {
    const unsubscribe = logger.subscribe(setAppLogs);
    initApp();
    
    const handleClickOutside = (event: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
      if (dateFilterRef.current && !dateFilterRef.current.contains(event.target as Node)) {
        setIsDateFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    
    return () => {
      unsubscribe();
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const availableDates = useMemo(() => {
    if (!excelData) return [];
    const dates = excelData.sections.map(s => s.date || 'S/Data');
    return Array.from(new Set(dates)).sort();
  }, [excelData]);

  const sortSectionsByDefault = (sections: TableSection[]): string[] => {
    const sorted = [...sections].sort((a, b) => {
      const titleA = a.title.trim().toLowerCase();
      const titleB = b.title.trim().toLowerCase();
      const isTotalA = titleA.includes('total inductors');
      const isTotalB = titleB.includes('total inductors');
      if (isTotalA && !isTotalB) return -1;
      if (!isTotalA && isTotalB) return 1;
      return titleA.localeCompare(titleB);
    });
    return sorted.map(s => s.id);
  };

  const initApp = async () => {
    try {
      const allSessions = await getAllSessions();
      setSessions(allSessions);
      
      if (allSessions.length > 0) {
        const lastId = getLastSessionId();
        const preferred = allSessions.find(s => s.id === lastId) || allSessions[0];
        loadSession(preferred);
        if (preferred.id !== lastId) setLastSessionId(preferred.id);
      }
    } catch (err) {
      logger.add("Error de sincronització inicial", "error");
    } finally {
      setTimeout(() => setIsInitializing(false), 500);
    }
  };

  const loadSession = (data: ExcelData) => {
    setExcelData(data);
    const order = sortSectionsByDefault(data.sections);
    setCustomDashboardOrder(order);
    setSelectedTableIds(order);
    const dates = Array.from(new Set(data.sections.map(s => s.date || 'S/Data'))).sort();
    setSelectedDates(dates);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    logger.add(`Analitzant: ${file.name}`);
    try {
      const data = await parseExcelFile(file);
      await saveData(data);
      const all = await getAllSessions();
      setSessions(all);
      loadSession(data);
      setLastSessionId(data.id);
      setCurrentView('dashboard');
    } catch (err) {
      logger.add("Error en l'anàlisi de dades", "error");
      alert("Error en llegir l'Excel. Comprova el format.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleSessionSelection = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSelectedSessionIds(prev => {
      if (prev.includes(id)) return prev.filter(sid => sid !== id);
      return [...prev, id].slice(0, 3);
    });
  };

  const toggleTableSelection = (id: string) => {
    setSelectedTableIds(prev => {
      if (prev.includes(id)) return prev.filter(tid => tid !== id);
      return [...prev, id];
    });
  };

  const toggleDateSelection = (date: string) => {
    setSelectedDates(prev => {
      if (prev.includes(date)) return prev.filter(d => d !== date);
      return [...prev, date];
    });
  };

  const selectAllTables = () => {
    if (excelData) setSelectedTableIds(excelData.sections.map(s => s.id));
  };

  const deselectAllTables = () => setSelectedTableIds([]);

  const selectAllDates = () => setSelectedDates(availableDates);

  const deselectAllDates = () => setSelectedDates([]);

  const handleDeleteSession = async (e: React.MouseEvent, id: string) => {
    e.preventDefault(); 
    e.stopPropagation();
    
    if (window.confirm("Vols esborrar aquest fitxer definitivament?")) {
      try {
        // Obtenim els IDs abans per evitar closures
        const isCurrentActive = excelDataRef.current?.id === id;

        // 1. Esborrat de la DB física
        await deleteSession(id);
        
        // 2. Actualització d'estats
        setSessions(prev => {
          const updated = prev.filter(s => s.id !== id);
          
          if (isCurrentActive) {
            if (updated.length > 0) {
              // Carreguem la següent disponible
              const nextSession = updated[0];
              // Fem servir timeout per assegurar que l'estat sessions ja s'ha processat
              setTimeout(() => {
                loadSession(nextSession);
                setLastSessionId(nextSession.id);
              }, 0);
            } else {
              setExcelData(null);
              setCustomDashboardOrder([]);
              setSelectedTableIds([]);
              setSelectedDates([]);
            }
          }
          return updated;
        });

        setSelectedSessionIds(prev => prev.filter(sid => sid !== id));
        logger.add("Sessió eliminada correctament", "success");
      } catch (err) {
        logger.add("L'esborrat ha fallat, refrescant estat...", "error");
        const all = await getAllSessions();
        setSessions(all);
      }
    }
  };

  const handleClearAll = async () => {
    if (window.confirm("⚠️ ATENCIÓ: Es perdrà tot l'històric local. Continuar?")) {
      try {
        await clearAllData();
        setSessions([]);
        setExcelData(null);
        setSelectedSessionIds([]);
        setCustomDashboardOrder([]);
        setSelectedTableIds([]);
        setSelectedDates([]);
      } catch (err) {
        logger.add("Error en purga total", "error");
        window.location.reload();
      }
    }
  };

  const orderedSections = useMemo(() => {
    if (!excelData) return [];
    const sections = [...excelData.sections];
    return sections.sort((a, b) => {
      const idxA = customDashboardOrder.indexOf(a.id);
      const idxB = customDashboardOrder.indexOf(b.id);
      if (idxA === -1 || idxB === -1) return 0;
      return idxA - idxB;
    });
  }, [excelData, customDashboardOrder]);

  const filteredSections = orderedSections.filter(s => 
    selectedTableIds.includes(s.id) && selectedDates.includes(s.date || 'S/Data')
  );

  const handleSectionDragStart = (id: string) => setDraggedSectionId(id);

  const handleSectionDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (draggedSectionId === null || draggedSectionId === targetId) return;

    const newOrder = [...customDashboardOrder];
    const fromPos = newOrder.indexOf(draggedSectionId);
    const toPos = newOrder.indexOf(targetId);
    
    if (fromPos === -1 || toPos === -1) return;

    newOrder.splice(fromPos, 1);
    newOrder.splice(toPos, 0, draggedSectionId);
    setCustomDashboardOrder(newOrder);
  };

  const NavContent = () => (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 pb-8">
        <div>
          <div className="flex items-center space-x-2 mb-3 px-2">
            <Info size={14} className="text-blue-500" />
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Instruccions</p>
          </div>
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-3 mx-2 mb-6 text-[11px] text-slate-400 leading-snug">
            Fitxer de seguiment: <br/>
            <span className="text-blue-400 font-bold">Seguiment inductors NNNN.xlsx</span>
          </div>
          
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 px-2">Anàlisi</p>
          <div className="space-y-1">
            <button 
              onClick={() => { setCurrentView('execution'); setIsMobileMenuOpen(false); }}
              disabled={!excelData}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all text-left ${!excelData ? 'opacity-40 cursor-not-allowed' : ''} ${currentView === 'execution' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <BarChart3 size={18} />
              <span className="text-sm font-bold">Execució per Inductor</span>
            </button>
            <button 
              onClick={() => { setCurrentView('dashboard'); setIsMobileMenuOpen(false); }}
              disabled={!excelData}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all text-left ${!excelData ? 'opacity-40 cursor-not-allowed' : ''} ${currentView === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <LayoutDashboard size={18} />
              <span className="text-sm font-bold">Dashboard Dades</span>
            </button>
            <button 
              onClick={() => { setCurrentView('evolution'); setIsMobileMenuOpen(false); }}
              disabled={selectedSessionIds.length === 0}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all text-left ${selectedSessionIds.length === 0 ? 'opacity-40 cursor-not-allowed' : ''} ${currentView === 'evolution' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <TrendingUp size={18} />
              <span className="text-sm font-bold">Comparativa Històrica</span>
            </button>
            <button 
              onClick={() => { setCurrentView('variations'); setIsMobileMenuOpen(false); }}
              disabled={selectedSessionIds.length < 2}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl transition-all text-left ${selectedSessionIds.length < 2 ? 'opacity-40 cursor-not-allowed' : ''} ${currentView === 'variations' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-slate-400 hover:bg-slate-800'}`}
            >
              <ArrowLeftRight size={18} />
              <span className="text-sm font-bold">Variacions d'Inductors</span>
            </button>
          </div>
        </div>

        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 px-2">Dades</p>
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full flex items-center space-x-3 px-3 py-2.5 bg-slate-800 text-blue-400 hover:text-white hover:bg-blue-600 rounded-xl transition-all text-left border border-slate-700 group"
          >
            <Upload size={18} className="group-hover:scale-110 transition-transform" />
            <span className="font-bold text-xs uppercase tracking-tight">{isUploading ? 'Processant...' : 'Nou Fitxer'}</span>
          </button>
        </div>

        <div>
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3 px-2">Històric local ({sessions.length})</p>
          <div className="space-y-1">
            {sessions.length > 0 ? sessions.map((s) => (
              <div 
                key={s.id}
                className={`group relative flex items-center p-2 rounded-xl transition-all border ${excelData?.id === s.id ? 'bg-slate-800 border-slate-700 text-white shadow-md' : 'border-transparent text-slate-400 hover:bg-slate-800/40'}`}
              >
                {/* Checkbox selector */}
                <button 
                  onClick={(e) => toggleSessionSelection(e, s.id)} 
                  className={`mr-2 flex-shrink-0 transition-colors ${selectedSessionIds.includes(s.id) ? 'text-blue-500' : 'text-slate-700 hover:text-slate-500'}`}
                >
                  <CheckCircle2 size={16} />
                </button>
                
                {/* Main click area to load */}
                <div 
                  onClick={() => { loadSession(s); setLastSessionId(s.id); setCurrentView('dashboard'); }}
                  className="flex flex-col min-w-0 flex-1 cursor-pointer pr-8"
                >
                  <span className="text-[11px] font-bold truncate leading-tight">{s.dataDate || 'S/Data'}</span>
                  <span className="text-[8px] text-slate-600 truncate italic leading-tight">{s.fileName}</span>
                </div>
                
                {/* Floating Trash Button */}
                <button 
                  onClick={(e) => handleDeleteSession(e, s.id)} 
                  className="absolute right-2 p-1.5 text-slate-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                  title="Esborrar definitivament"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )) : (
              <p className="text-[10px] text-slate-600 italic px-2">Sense dades prèvies.</p>
            )}
          </div>
        </div>
      </div>
      
      <div className="pt-4 mt-4 border-t border-slate-800">
        <button 
          onClick={() => setShowLogs(!showLogs)}
          className="w-full flex items-center justify-between px-3 py-2 text-slate-500 hover:text-white transition-colors"
        >
          <div className="flex items-center space-x-2 text-[9px] font-bold uppercase tracking-widest">
            <Terminal size={14} />
            <span>Consola de Sistema</span>
          </div>
          {showLogs ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
        </button>
        
        {showLogs && (
          <div className="px-3 py-2 max-h-32 overflow-y-auto bg-black/30 rounded-lg mx-2 mb-4 font-mono text-[8px] text-slate-400 no-scrollbar">
            {appLogs.map((l, i) => (
              <div key={i} className={`mb-1 ${l.level === 'error' ? 'text-red-400' : l.level === 'success' ? 'text-emerald-400' : ''}`}>
                <span className="opacity-40">[{l.timestamp}]</span> {l.message}
              </div>
            ))}
          </div>
        )}

        {sessions.length > 0 && (
          <button 
            onClick={handleClearAll}
            className="w-full flex items-center space-x-3 px-3 py-2.5 text-red-500/60 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all text-left group"
          >
            <AlertTriangle size={14} className="group-hover:animate-pulse" />
            <span className="text-[9px] font-black uppercase tracking-widest">Neteja Total del Sistema</span>
          </button>
        )}
      </div>
    </div>
  );

  if (isInitializing) return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center space-y-4">
      <RefreshCw className="animate-spin text-blue-500 w-10 h-10" />
      <span className="text-white text-[11px] font-black uppercase tracking-[0.4em]">Sincronitzant...</span>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 font-inter text-slate-900">
      <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".xlsx, .xls" className="hidden" />

      {/* Print & Custom Styles */}
      <style>{`
        @media print {
          body, html, #root { background: white !important; height: auto !important; overflow: visible !important; }
          aside, header, button, .chat-bot-trigger, .no-print { display: none !important; }
          main { padding: 0 !important; margin: 0 !important; width: 100% !important; display: block !important; overflow: visible !important; height: auto !important; }
          .flex-1 { flex: none !important; display: block !important; overflow: visible !important; height: auto !important; }
          .grid { display: block !important; }
          .grid > div { margin-bottom: 2rem !important; page-break-inside: avoid !important; break-inside: avoid !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>

      {isMobileMenuOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />}

      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-64 bg-slate-900 p-6 z-50 transition-transform ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex items-center justify-between text-white mb-8">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-black text-sm">IN</div>
            <span className="text-xl font-black tracking-tighter">INDUCTORS</span>
          </div>
          <button className="lg:hidden" onClick={() => setIsMobileMenuOpen(false)}><X size={20} /></button>
        </div>
        <nav className="h-[calc(100%-6rem)]"><NavContent /></nav>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto print:overflow-visible print:block">
        <header className="h-14 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between sticky top-0 z-20 shadow-sm print:hidden">
          <div className="flex items-center space-x-3">
            <button className="lg:hidden p-2 text-slate-600" onClick={() => setIsMobileMenuOpen(true)}><Menu size={20} /></button>
            <div className="relative" ref={filterRef}>
              <button 
                onClick={() => { setIsFilterOpen(!isFilterOpen); setIsDateFilterOpen(false); }}
                disabled={!excelData}
                className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-50"
              >
                <Filter size={14} className="text-slate-400" />
                <span className="hidden sm:inline">Taules ({selectedTableIds.length})</span>
                <ChevronDown size={14} className={`text-slate-400 transition-transform ${isFilterOpen ? 'rotate-180' : ''}`} />
              </button>
              {isFilterOpen && excelData && (
                <div className="absolute top-full left-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50 overflow-hidden">
                  <div className="px-3 py-2 border-b flex items-center justify-between bg-slate-50 text-[10px] font-black uppercase text-slate-400">
                    <span>Taules</span>
                    <div className="flex space-x-2">
                      <button onClick={selectAllTables} className="text-blue-600">Totes</button>
                      <button onClick={deselectAllTables} className="text-red-500">Cap</button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto no-scrollbar">
                    {orderedSections.map((s) => (
                      <div key={s.id} onClick={() => toggleTableSelection(s.id)} className="flex items-center px-3 py-2 hover:bg-slate-50 cursor-pointer">
                        <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${selectedTableIds.includes(s.id) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                          {selectedTableIds.includes(s.id) && <Check size={10} strokeWidth={4} />}
                        </div>
                        <span className={`ml-3 text-[11px] font-bold truncate ${selectedTableIds.includes(s.id) ? 'text-slate-900' : 'text-slate-400'}`}>{s.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative" ref={dateFilterRef}>
              <button 
                onClick={() => { setIsDateFilterOpen(!isDateFilterOpen); setIsFilterOpen(false); }}
                disabled={!excelData || availableDates.length === 0}
                className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-700 disabled:opacity-50"
              >
                <Calendar size={14} className="text-slate-400" />
                <span className="hidden sm:inline">Dates ({selectedDates.length})</span>
                <ChevronDown size={14} className={`text-slate-400 transition-transform ${isDateFilterOpen ? 'rotate-180' : ''}`} />
              </button>
              {isDateFilterOpen && (
                <div className="absolute top-full left-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 py-2 z-50">
                  <div className="px-3 py-2 border-b flex items-center justify-between bg-slate-50 text-[10px] font-black uppercase text-slate-400">
                    <span>Dates</span>
                    <div className="flex space-x-2">
                      <button onClick={selectAllDates} className="text-blue-600">Totes</button>
                      <button onClick={deselectAllDates} className="text-red-500">Cap</button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto no-scrollbar">
                    {availableDates.map((date) => (
                      <div key={date} onClick={() => toggleDateSelection(date)} className="flex items-center px-3 py-2 hover:bg-slate-50 cursor-pointer">
                        <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${selectedDates.includes(date) ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300'}`}>
                          {selectedDates.includes(date) && <Check size={10} strokeWidth={4} />}
                        </div>
                        <span className={`ml-3 text-[11px] font-bold ${selectedDates.includes(date) ? 'text-slate-900' : 'text-slate-400'}`}>{date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-4">
             <span className="hidden sm:block text-[10px] text-slate-400 font-bold uppercase">SGE Inductors Pro</span>
             <img src="https://ui-avatars.com/api/?name=Inductors&background=2563eb&color=fff&bold=true" className="w-8 h-8 rounded-lg shadow-sm" alt="IN" />
          </div>
        </header>

        <div className="flex-1 p-4 md:p-8 print:p-0">
          {!excelData ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-20">
              <div className="w-20 h-20 bg-blue-50 rounded-3xl flex items-center justify-center mb-6 text-blue-600 shadow-sm border border-blue-100">
                <FileSpreadsheet size={36} />
              </div>
              <h1 className="text-2xl font-black mb-2 tracking-tight uppercase">SGE Inductors</h1>
              <p className="text-slate-500 text-sm max-w-xs mb-8">Pestaña de resum buida. Carrega el fitxer Excel per començar l'anàlisi.</p>
              <button onClick={() => fileInputRef.current?.click()} className="flex items-center space-x-3 px-8 py-3 bg-blue-600 text-white font-black text-xs uppercase rounded-xl hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 active:scale-95">
                <Upload size={18} />
                <span>Carregar Excel</span>
              </button>
            </div>
          ) : (
            <>
              {currentView === 'dashboard' && (
                <div className="space-y-6 animate-in fade-in duration-500">
                  <div className="flex items-center justify-between bg-white p-5 rounded-2xl border border-slate-200 shadow-sm print:shadow-none print:border-b-2 print:border-slate-300 print:rounded-none">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white print:bg-slate-900">
                        <Calendar size={24} />
                      </div>
                      <div>
                        <h2 className="text-3xl font-black tracking-tighter uppercase leading-none text-slate-900">
                          Dashboard: {excelData.dataDate}
                        </h2>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-1.5">{excelData.fileName}</p>
                      </div>
                    </div>
                    <button onClick={() => window.print()} className="inline-flex items-center space-x-2 px-5 py-2.5 bg-slate-900 text-white text-xs font-black uppercase rounded-xl print:hidden">
                      <Printer size={16} />
                      <span>PDF</span>
                    </button>
                  </div>
                  {filteredSections.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 print:block print:space-y-8">
                      {filteredSections.map(s => (
                        <div 
                          key={s.id} 
                          draggable 
                          onDragStart={() => handleSectionDragStart(s.id)} 
                          onDragOver={(e) => handleSectionDragOver(e, s.id)} 
                          onDragEnd={() => setDraggedSectionId(null)}
                          className={`relative group transition-all duration-300 print:break-inside-avoid ${draggedSectionId === s.id ? 'opacity-40 scale-95' : 'opacity-100'}`}
                        >
                          <div className="absolute top-2.5 left-2.5 z-20 opacity-0 group-hover:opacity-100 bg-white/80 backdrop-blur-sm rounded-lg p-1 shadow-sm cursor-grab active:cursor-grabbing text-slate-400 print:hidden">
                            <GripVertical size={14} />
                          </div>
                          <DashboardCard section={s} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-20 text-center bg-white rounded-3xl border border-slate-100 shadow-inner">
                      <Filter size={32} className="mx-auto text-slate-200 mb-3" />
                      <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">Cap taula coincideix amb els filtres</p>
                    </div>
                  )}
                </div>
              )}
              {currentView === 'evolution' && <EvolutionView sessions={sessions.filter(s => selectedSessionIds.includes(s.id))} />}
              {currentView === 'execution' && <ClientExecutionView excelData={excelData} />}
              {currentView === 'variations' && <VariationsView sessions={sessions.filter(s => selectedSessionIds.includes(s.id))} />}
            </>
          )}
        </div>
        <ChatBot excelData={excelData} />
      </main>
    </div>
  );
};

export default App;
