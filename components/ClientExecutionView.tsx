
import React, { useMemo, useState, useEffect } from 'react';
import { ExcelData } from '../types';
import { Info, Users, ArrowRight, Calendar, ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';

interface ClientExecutionViewProps {
  excelData: ExcelData;
}

const euroFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
});

const ClientExecutionView: React.FC<ClientExecutionViewProps> = ({ excelData }) => {
  const [orderedIndices, setOrderedIndices] = useState<number[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const parseNumeric = (val: any): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const clean = val.replace(/\s/g, '').replace(/\./g, '').replace(',', '.').replace(/[€$]/g, '');
      const n = parseFloat(clean);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  };

  const sectionsWithData = useMemo(() => {
    const processed = excelData.sections.map(section => {
      const headers = section.headers.map(h => h.toUpperCase().trim());
      const totalIdx = headers.findIndex(h => h === 'CE' || h === 'CE 2025' || h === 'CE2025' || h.includes('CE 2025'));
      const inductorIdx = headers.findIndex(h => h.includes('INDUCTOR'));
      const romanentIdx = headers.findIndex(h => h.includes('ROMANENT'));
      const clientIdx = headers.findIndex(h => h.includes('CLIENT'));

      if (totalIdx === -1 || inductorIdx === -1 || romanentIdx === -1) return null;

      const clientsData = section.data.map(row => {
        const clientName = String(row[section.headers[clientIdx !== -1 ? clientIdx : 0]]);
        const total = parseNumeric(row[section.headers[totalIdx]]);
        const realInductor = parseNumeric(row[section.headers[inductorIdx]]);
        const romanent = parseNumeric(row[section.headers[romanentIdx]]);

        const effectiveTotal = Math.max(Math.abs(total), Math.abs(realInductor) + Math.abs(romanent), 1);
        const inductorPct = Math.round((realInductor / effectiveTotal) * 100);
        const romanentPct = Math.round((romanent / effectiveTotal) * 100);

        return {
          name: clientName,
          total,
          inductor: realInductor,
          romanent,
          inductorPct,
          romanentPct
        };
      }).filter(d => d.total !== 0 || d.inductor !== 0);

      return {
        title: section.title,
        date: section.date,
        clients: clientsData
      };
    }).filter((s): s is { title: string; date: string; clients: any } => s !== null && s.clients.length > 0);
    
    return processed.sort((a, b) => {
      const titleA = a.title.trim().toLowerCase();
      const titleB = b.title.trim().toLowerCase();
      
      const isTotalA = titleA.includes('total inductors');
      const isTotalB = titleB.includes('total inductors');

      if (isTotalA && !isTotalB) return -1;
      if (!isTotalA && isTotalB) return 1;
      
      return titleA.localeCompare(titleB);
    });
  }, [excelData]);

  useEffect(() => {
    setOrderedIndices(sectionsWithData.map((_, i) => i));
  }, [sectionsWithData]);

  const moveItem = (index: number, direction: 'prev' | 'next') => {
    const newOrder = [...orderedIndices];
    const pos = newOrder.indexOf(index);
    if (direction === 'prev' && pos > 0) {
      [newOrder[pos], newOrder[pos - 1]] = [newOrder[pos - 1], newOrder[pos]];
    } else if (direction === 'next' && pos < newOrder.length - 1) {
      [newOrder[pos], newOrder[pos + 1]] = [newOrder[pos + 1], newOrder[pos]];
    }
    setOrderedIndices(newOrder);
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newOrder = [...orderedIndices];
    const fromPos = newOrder.indexOf(draggedIndex);
    const toPos = newOrder.indexOf(index);
    
    newOrder.splice(fromPos, 1);
    newOrder.splice(toPos, 0, draggedIndex);
    setOrderedIndices(newOrder);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 print:pb-0">
      {/* CSS Forzado para Impresión de Gráficos */}
      <style>{`
        @media print {
          .progress-bar-container {
            border: 1px solid #e2e8f0 !important;
            background-color: #f8fafc !important;
          }
          .inductor-bar {
            background-color: #1d4ed8 !important; /* Blue-700 */
          }
          .romanent-bar {
            background-color: #059669 !important; /* Emerald-600 */
          }
        }
      `}</style>

      <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 print:border-none print:shadow-none print:mb-8 print:p-0">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm border border-emerald-100 print:bg-slate-900 print:text-white">
            <Users size={28} />
          </div>
          <div>
            <h2 className="text-3xl font-black tracking-tighter uppercase leading-none text-slate-900">
              {excelData.executionTitlePrefix ? `${excelData.executionTitlePrefix}: ` : ''}Execució per Inductor
            </h2>
            <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-2 flex items-center">
              Anàlisi proporcional d'Inductor vs Romanent sobre CE
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-blue-700 rounded-full shadow-sm print:bg-blue-700"></div>
            <span className="text-[10px] font-bold text-slate-600 uppercase">Inductor</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-emerald-600 rounded-full shadow-sm print:bg-emerald-600"></div>
            <span className="text-[10px] font-bold text-slate-600 uppercase">Romanent</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start print:block print:space-y-12">
        {orderedIndices.map((idx) => {
          const section = sectionsWithData[idx];
          if (!section) return null;
          return (
            <div 
              key={idx} 
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragEnd={() => setDraggedIndex(null)}
              className={`space-y-4 group/section transition-all duration-300 print:break-inside-avoid ${draggedIndex === idx ? 'opacity-40 scale-95 cursor-grabbing' : 'opacity-100 cursor-default'}`}
            >
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center space-x-3">
                  <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-blue-500 transition-colors print:hidden">
                    <GripVertical size={18} />
                  </div>
                  <div className="w-1 h-6 bg-blue-600 rounded-full shadow-sm"></div>
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight truncate max-w-[250px]">{section.title}</h3>
                </div>
                {section.date && (
                  <div className="flex items-center space-x-1.5 px-2 py-0.5 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <Calendar size={10} className="text-blue-500" />
                    <span className="text-[9px] font-black text-slate-600 uppercase tracking-tight">{section.date}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {section.clients.map((client, cIdx) => (
                  <div key={cIdx} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all group print:rounded-none">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <div className="flex items-center space-x-2 min-w-0">
                        <span className="text-[11px] font-black text-slate-900 truncate">{client.name}</span>
                        <ArrowRight size={12} className="text-slate-300 flex-shrink-0 print:hidden" />
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter truncate">CE: {euroFormatter.format(client.total)}</span>
                      </div>
                      <div className="flex items-center space-x-3 text-[9px] font-bold flex-shrink-0">
                         <span className="text-blue-600">{euroFormatter.format(client.inductor)}</span>
                         <span className="text-slate-300">/</span>
                         <span className="text-emerald-600">{euroFormatter.format(client.romanent)}</span>
                      </div>
                    </div>

                    <div className="relative w-full h-7 bg-slate-100 rounded-lg overflow-hidden flex shadow-[inset_0_2px_4px_rgba(0,0,0,0.05)] border border-slate-200/50 progress-bar-container">
                      <div 
                        style={{ width: `${client.inductorPct}%` }}
                        className="h-full bg-blue-600 flex items-center justify-center text-white text-[9px] font-black transition-all duration-700 relative inductor-bar"
                      >
                        <span className="relative z-10 drop-shadow-sm">
                          {client.inductorPct > 10 && `${client.inductorPct}%`}
                        </span>
                      </div>
                      
                      <div 
                        style={{ width: `${client.romanentPct}%` }}
                        className="h-full bg-emerald-500 flex items-center justify-center text-white text-[9px] font-black transition-all duration-700 border-l border-white/20 relative romanent-bar"
                      >
                        <span className="relative z-10 drop-shadow-sm">
                          {client.romanentPct > 10 && `${client.romanentPct}%`}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {sectionsWithData.length === 0 && (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-200 shadow-sm">
           <Info size={40} className="mx-auto text-slate-200 mb-4" />
           <p className="text-slate-400 font-bold uppercase text-xs tracking-widest px-10">No s'han pogut calcular les mètriques d'execució. Verifica que el fitxer contingui les columnes "CE", "Inductor" i "Romanent".</p>
        </div>
      )}
    </div>
  );
};

export default ClientExecutionView;
