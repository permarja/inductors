
import React, { useMemo, useState, useEffect } from 'react';
import { ExcelData } from '../types';
import { 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Info, AlertCircle, ChevronLeft, ChevronRight, GripVertical, TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface EvolutionViewProps {
  sessions: ExcelData[];
}

const COLORS = ['#10b981', '#3b82f6', '#f59e0b']; // Emerald, Blue, Amber

const euroFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 0,
});

const CustomTooltip = ({ active, payload, label, keys }: any) => {
  if (active && payload && payload.length) {
    const hasMultiple = payload.length >= 2;
    let diff = 0;
    let diffPercent = 0;

    if (hasMultiple) {
      const latest = payload[0].value;
      const previous = payload[1].value;
      diff = latest - previous;
      diffPercent = previous !== 0 ? (diff / Math.abs(previous)) * 100 : 0;
    }

    return (
      <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-2xl border border-slate-200 min-w-[200px] animate-in zoom-in-95 duration-200">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-100 pb-2">{label}</p>
        <div className="space-y-2">
          {payload.map((entry: any, index: number) => (
            <div key={index} className="flex items-center justify-between space-x-4">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></div>
                <span className="text-[10px] font-bold text-slate-600 truncate max-w-[100px]">{entry.name}</span>
              </div>
              <span className="text-[10px] font-mono font-black text-slate-900">{euroFormatter.format(entry.value)}</span>
            </div>
          ))}
        </div>

        {hasMultiple && (
          <div className="mt-3 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black text-slate-400 uppercase tracking-tight">Diferència</span>
              <div className={`flex items-center space-x-1 ${diff > 0 ? 'text-blue-600' : diff < 0 ? 'text-red-500' : 'text-slate-400'}`}>
                {diff > 0 ? <TrendingUp size={10} /> : diff < 0 ? <TrendingDown size={10} /> : <Minus size={10} />}
                <span className="text-[10px] font-black font-mono">
                  {diff > 0 ? '+' : ''}{euroFormatter.format(diff)}
                </span>
              </div>
            </div>
            <p className={`text-right text-[8px] font-bold mt-0.5 ${diff > 0 ? 'text-blue-400' : diff < 0 ? 'text-red-400' : 'text-slate-300'}`}>
              {diff > 0 ? '+' : ''}{diffPercent.toFixed(1)}% vs anterior
            </p>
          </div>
        )}
      </div>
    );
  }
  return null;
};

const EvolutionView: React.FC<EvolutionViewProps> = ({ sessions }) => {
  const [orderedIndices, setOrderedIndices] = useState<number[]>([]);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const sortedSessions = useMemo(() => 
    [...sessions].sort((a, b) => b.uploadTimestamp - a.uploadTimestamp)
  , [sessions]);

  const matchedTables = useMemo(() => {
    if (sortedSessions.length === 0) return [];

    const baseSession = sortedSessions[0];
    const results: { title: string; chartData: any[]; keys: string[] }[] = [];

    baseSession.sections.forEach(baseTable => {
      const compareCol = baseTable.summary.numericColumns.find(c => c.toUpperCase().includes('INDUCTOR')) 
                        || baseTable.summary.numericColumns[0];
      
      if (!compareCol) return;

      const chartData: any[] = [];
      const keys: string[] = sortedSessions.map(s => s.dataDate || s.id.substring(0, 8));

      baseTable.data.forEach(baseRow => {
        const clientKey = Object.keys(baseRow)[0];
        const clientVal = String(baseRow[clientKey]);
        
        const dataPoint: any = { name: clientVal };

        sortedSessions.forEach((session, sIdx) => {
          const tableInSession = session.sections.find(p => p.title === baseTable.title);
          const key = keys[sIdx];

          if (tableInSession) {
            const rowInSession = tableInSession.data.find(r => String(r[Object.keys(r)[0]]) === clientVal);
            const val = rowInSession ? rowInSession[compareCol] : 0;
            
            const parse = (v: any) => {
              if (typeof v === 'number') return v;
              if (typeof v === 'string') {
                const clean = v.replace(/\s/g, '').replace(/\./g, '').replace(',', '.').replace(/[€$]/g, '');
                const n = parseFloat(clean);
                return isNaN(n) ? 0 : n;
              }
              return 0;
            };
            dataPoint[key] = parse(val);
          } else {
            dataPoint[key] = 0;
          }
        });

        chartData.push(dataPoint);
      });

      if (chartData.length > 0) {
        results.push({
          title: baseTable.title,
          chartData,
          keys
        });
      }
    });

    // Ordenem per prioritzar 'Total Inductors'
    return results.sort((a, b) => {
      const tA = a.title.toLowerCase();
      const tB = b.title.toLowerCase();
      const isTotalA = tA.includes('total inductors');
      const isTotalB = tB.includes('total inductors');
      if (isTotalA && !isTotalB) return -1;
      if (!isTotalA && isTotalB) return 1;
      return tA.localeCompare(tB);
    });
  }, [sortedSessions]);

  useEffect(() => {
    setOrderedIndices(matchedTables.map((_, i) => i));
  }, [matchedTables]);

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

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 bg-white rounded-3xl border border-slate-200 shadow-sm text-center px-6">
        <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-4 border border-blue-100">
          <AlertCircle className="text-blue-600" size={32} />
        </div>
        <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Cap fitxer seleccionat</h3>
        <p className="text-slate-500 text-sm max-w-sm mt-2">
          Selecciona de 1 a 3 fitxers del menú lateral (icona de cercle) per visualitzar la comparativa.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-slate-900 p-6 rounded-3xl text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="text-3xl font-black tracking-tighter uppercase">Anàlisi Multivariable</h2>
            <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
              Comparant {sessions.length} període{sessions.length > 1 ? 's' : ''} seleccionat{sessions.length > 1 ? 's' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {sortedSessions.map((s, i) => (
              <div key={s.id} className="flex items-center space-x-2 bg-slate-800/80 backdrop-blur-sm px-4 py-2 rounded-2xl border border-slate-700/50">
                <div className="w-3 h-3 rounded-full shadow-[0_0_8px_rgba(0,0,0,0.5)]" style={{ backgroundColor: COLORS[i] }}></div>
                <div className="flex items-center space-x-2">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Sèrie {i + 1}</span>
                    <span className="text-xs font-mono font-bold text-white">{s.dataDate || 'S/Data'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-20">
        {orderedIndices.map((idx) => {
          const item = matchedTables[idx];
          if (!item) return null;
          return (
            <div 
              key={idx} 
              draggable
              onDragStart={() => handleDragStart(idx)}
              onDragOver={(e) => handleDragOver(e, idx)}
              onDragEnd={() => setDraggedIndex(null)}
              className={`bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-blue-300 transition-all flex flex-col h-[400px] group/chart ${draggedIndex === idx ? 'opacity-40 scale-95 cursor-grabbing' : 'opacity-100 cursor-default'}`}
            >
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3 truncate">
                  <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-blue-500 transition-colors">
                    <GripVertical size={18} />
                  </div>
                  <div className="hidden group-hover/chart:flex items-center bg-slate-50 border border-slate-200 rounded-lg overflow-hidden flex-shrink-0">
                    <button 
                      onClick={() => moveItem(idx, 'prev')}
                      className="p-1 hover:bg-white text-slate-400 hover:text-blue-600 transition-colors border-r border-slate-200"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button 
                      onClick={() => moveItem(idx, 'next')}
                      className="p-1 hover:bg-white text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                  <h3 className="text-[11px] font-black text-slate-900 uppercase tracking-tight truncate">
                    {item.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {item.keys.map((key, kIdx) => (
                    <div key={key} className="flex items-center space-x-1">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[kIdx] }}></div>
                      <span className="text-[8px] font-bold text-slate-400 uppercase">{key}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex-1 w-full min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={item.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      {item.keys.map((key, kIdx) => (
                        <linearGradient key={key} id={`colorGrad-${idx}-${kIdx}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={COLORS[kIdx]} stopOpacity={0.15}/>
                          <stop offset="95%" stopColor={COLORS[kIdx]} stopOpacity={0}/>
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 9, fontWeight: 700, fill: '#64748b' }}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 8, fontWeight: 700, fill: '#64748b' }}
                      tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
                    />
                    <Tooltip content={<CustomTooltip keys={item.keys} />} />
                    {item.keys.map((key, kIdx) => (
                      <Area 
                        key={key}
                        type="monotone" 
                        dataKey={key} 
                        stroke={COLORS[kIdx]} 
                        strokeWidth={3}
                        fillOpacity={1} 
                        fill={`url(#colorGrad-${idx}-${kIdx})`} 
                        dot={{ r: 3, fill: COLORS[kIdx], strokeWidth: 1.5, stroke: '#fff' }}
                        activeDot={{ r: 5, strokeWidth: 0 }}
                      />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              
              <div className="mt-4 pt-4 border-t border-slate-50 flex items-center space-x-2">
                 <Info size={12} className="text-slate-400" />
                 <p className="text-[9px] text-slate-500 font-medium italic">Anàlisi comparativa d'inductors amb càlcul de delta evolutiva.</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EvolutionView;
