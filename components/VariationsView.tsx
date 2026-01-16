
import React, { useMemo } from 'react';
import { ExcelData } from '../types';
import { ArrowLeftRight, TrendingUp, TrendingDown, Minus, Info, AlertCircle, Bookmark, Table as TableIcon } from 'lucide-react';

interface VariationItem {
  client: string;
  sectionTitle: string;
  oldValue: number;
  newValue: number;
  diff: number;
}

interface GroupedVariations {
  [sectionTitle: string]: VariationItem[];
}

interface VariationsViewProps {
  sessions: ExcelData[];
}

const euroFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
});

const VariationsView: React.FC<VariationsViewProps> = ({ sessions }) => {
  const parseNumeric = (val: any): number => {
    if (typeof val === 'number') return val;
    if (typeof val === 'string') {
      const clean = val.replace(/\s/g, '').replace(/\./g, '').replace(',', '.').replace(/[€$]/g, '');
      const n = parseFloat(clean);
      return isNaN(n) ? 0 : n;
    }
    return 0;
  };

  const groupedVariations = useMemo(() => {
    if (sessions.length < 2) return {};

    const sorted = [...sessions].sort((a, b) => b.uploadTimestamp - a.uploadTimestamp);
    const newest = sorted[0];
    const oldest = sorted[sorted.length - 1];

    const groups: GroupedVariations = {};

    newest.sections.forEach(newSection => {
      const oldSection = oldest.sections.find(s => s.title === newSection.title);
      if (!oldSection) return;

      const newHeaderIdx = newSection.headers.findIndex(h => h.toUpperCase().includes('INDUCTOR'));
      const oldHeaderIdx = oldSection.headers.findIndex(h => h.toUpperCase().includes('INDUCTOR'));

      if (newHeaderIdx === -1 || oldHeaderIdx === -1) return;

      const headerNameNew = newSection.headers[newHeaderIdx];
      const headerNameOld = oldSection.headers[oldHeaderIdx];

      newSection.data.forEach(newRow => {
        const clientKey = Object.keys(newRow)[0];
        let clientName = String(newRow[clientKey]);
        
        if (clientName === 'null' || !clientName || clientName.trim() === '') {
          clientName = 'TOTAL SECCIÓ';
        }
        
        const oldRow = oldSection.data.find(r => {
            const rKey = Object.keys(r)[0];
            const rName = String(r[rKey]);
            const normalizedRName = (rName === 'null' || !rName || rName.trim() === '') ? 'TOTAL SECCIÓ' : rName;
            return normalizedRName === clientName;
        });
        
        const newValue = parseNumeric(newRow[headerNameNew]);
        const oldValue = oldRow ? parseNumeric(oldRow[headerNameOld]) : 0;
        const diff = newValue - oldValue;

        if (Math.abs(diff) > 0.01) {
          if (!groups[newSection.title]) {
            groups[newSection.title] = [];
          }
          groups[newSection.title].push({
            client: clientName,
            sectionTitle: newSection.title,
            oldValue,
            newValue,
            diff
          });
        }
      });
    });

    Object.keys(groups).forEach(title => {
        groups[title].sort((a, b) => {
            if (a.client === 'TOTAL SECCIÓ') return -1;
            if (b.client === 'TOTAL SECCIÓ') return 1;
            return Math.abs(b.diff) - Math.abs(a.diff);
        });
    });

    return groups;
  }, [sessions]);

  const hasVariations = Object.keys(groupedVariations).length > 0;

  if (sessions.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center py-24 bg-white rounded-3xl border border-slate-200 shadow-sm text-center px-6">
        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 border border-blue-100">
          <AlertCircle className="text-blue-600" size={32} />
        </div>
        <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Es requereixen almenys 2 fitxers</h3>
        <p className="text-slate-500 text-sm max-w-sm mt-2">
          Selecciona almenys 2 fitxers de l'històric (icona de cercle) per comparar les variacions dels inductors.
        </p>
      </div>
    );
  }

  const sortedSessions = [...sessions].sort((a, b) => b.uploadTimestamp - a.uploadTimestamp);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      {/* Header View */}
      <div className="flex items-center justify-between bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm print:border-none print:shadow-none print:p-0 print:mb-8 print:border-b-2 print:pb-4">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-lg">
            <ArrowLeftRight size={24} />
          </div>
          <div>
            <div className="flex items-center space-x-2 mb-0.5">
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-blue-600">Anàlisi de Variacions</span>
            </div>
            <h2 className="text-3xl font-black tracking-tighter uppercase leading-none text-slate-900">
              Diferència d'Imports: {sortedSessions[sortedSessions.length - 1].dataDate} vs {sortedSessions[0].dataDate}
            </h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-1.5 italic tracking-tight">Detectades variacions en {Object.keys(groupedVariations).length} inductors</p>
          </div>
        </div>
      </div>

      {/* Variations Grid */}
      {hasVariations ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 print:flex print:flex-col print:gap-10">
          {(Object.entries(groupedVariations) as [string, VariationItem[]][])
            .sort(([titleA], [titleB]) => {
              const tA = titleA.toLowerCase();
              const tB = titleB.toLowerCase();
              const isTotalA = tA.includes('total inductors');
              const isTotalB = tB.includes('total inductors');
              if (isTotalA && !isTotalB) return -1;
              if (!isTotalA && isTotalB) return 1;
              return tA.localeCompare(tB);
            })
            .map(([title, items]) => (
            <div key={title} className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full hover:border-blue-300 transition-all break-inside-avoid">
              {/* Card Title Bar */}
              <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center space-x-2 overflow-hidden">
                  <div className="p-1 bg-blue-600 rounded text-white flex-shrink-0">
                    <ArrowLeftRight size={12} />
                  </div>
                  <h3 className="text-[11px] font-black text-slate-900 tracking-tight uppercase truncate">
                    {title}
                  </h3>
                </div>
                <div className="flex items-center space-x-1 px-1.5 py-0.5 bg-blue-50 border border-blue-100 rounded text-[9px] font-bold text-blue-600">
                  {items.length} canvis
                </div>
              </div>

              {/* Card Table */}
              <div className="p-0 flex-1 overflow-x-auto">
                <table className="w-full text-left text-[10px] border-collapse min-w-full">
                  <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] font-bold sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-1.5 border-b border-slate-100 whitespace-nowrap">Client</th>
                      <th className="px-3 py-1.5 border-b border-slate-100 text-right whitespace-nowrap">Inici</th>
                      <th className="px-3 py-1.5 border-b border-slate-100 text-right whitespace-nowrap">Nou</th>
                      <th className="px-3 py-1.5 border-b border-slate-100 text-right whitespace-nowrap">Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {items.map((row, i) => {
                      const isTotal = row.client === 'TOTAL SECCIÓ';
                      return (
                        <tr key={i} className="hover:bg-blue-50/30 transition-colors">
                          <td className={`px-3 py-1.5 border-r border-slate-50 whitespace-nowrap ${isTotal ? 'font-black text-blue-800 bg-blue-50/20' : 'text-slate-700 font-medium'}`}>
                            {row.client}
                          </td>
                          <td className="px-3 py-1.5 border-r border-slate-50 text-right font-mono text-slate-400 whitespace-nowrap">
                            {euroFormatter.format(row.oldValue)}
                          </td>
                          <td className="px-3 py-1.5 border-r border-slate-50 text-right font-mono text-slate-900 font-bold whitespace-nowrap">
                            {euroFormatter.format(row.newValue)}
                          </td>
                          <td className="px-3 py-1.5 text-right whitespace-nowrap">
                            <div className={`flex items-center justify-end space-x-1 font-mono font-black ${row.diff > 0 ? 'text-blue-600' : 'text-red-500'}`}>
                              {row.diff > 0 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
                              <span>{row.diff > 0 ? '+' : ''}{euroFormatter.format(row.diff)}</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="py-20 text-center bg-white rounded-3xl border border-slate-100 shadow-inner">
          <Minus size={32} className="mx-auto text-slate-200 mb-3" />
          <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">No s'han detectat variacions significatives</p>
        </div>
      )}
      
      {/* Footer Info */}
      <div className="mt-8 p-4 bg-slate-100 rounded-2xl border border-slate-200 flex items-center space-x-3 text-slate-500">
        <Info size={16} className="flex-shrink-0" />
        <p className="text-[10px] font-medium leading-relaxed italic">
          L'anàlisi de variacions agrupa automàticament els clients i calcula la delta entre els dos períodes seleccionats. 
          S'ha utilitzat la columna "Inductor" com a base per a la comparativa.
        </p>
      </div>
    </div>
  );
};

export default VariationsView;
