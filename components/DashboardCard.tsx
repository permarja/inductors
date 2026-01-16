
import React from 'react';
import { TableSection } from '../types';
import { Table as TableIcon, Calendar } from 'lucide-react';

interface DashboardCardProps {
  section: TableSection;
}

/**
 * Formatter for Euro currency: 1.234,56 €
 */
const euroFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DashboardCard: React.FC<DashboardCardProps> = ({ section }) => {
  
  /**
   * Check if a header should be centered based on keywords
   */
  const shouldCenterHeader = (header: string): boolean => {
    const h = header.toUpperCase().replace(/\s/g, '');
    return h === 'CE' || h === 'CE2025' || h === 'INDUCTOR' || h === 'ROMANENT';
  };

  /**
   * Helper to determine if a value is negative.
   */
  const isNegativeValue = (value: any): boolean => {
    if (value === null || value === undefined || value === '') return false;
    
    if (typeof value === 'number') {
      return value < 0;
    }
    
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed || trimmed === '-') return false;
      
      if (trimmed.startsWith('(') && trimmed.endsWith(')')) return true;
      
      const cleanValue = trimmed
        .replace(/\s/g, '')
        .replace(/\./g, '')
        .replace(',', '.')
        .replace(/[–—]/g, '-')
        .replace(/[€$]/g, '');
        
      const num = parseFloat(cleanValue);
      return !isNaN(num) && num < 0;
    }
    
    return false;
  };

  /**
   * Formats a cell value based on its content and column type.
   */
  const formatCell = (value: any, header: string, isNumericCol: boolean) => {
    if (value === null || value === undefined || value === '' || value === '-') return '-';
    
    if (header.toLowerCase().includes('client') || header.match(/^[0-9K]+$/)) {
      return String(value);
    }

    if (isNumericCol) {
      let num = 0;
      if (typeof value === 'number') {
        num = value;
      } else if (typeof value === 'string') {
        const trimmed = value.trim();
        const isParens = trimmed.startsWith('(') && trimmed.endsWith(')');
        let cleanValue = trimmed
          .replace(/\s/g, '')
          .replace(/\./g, '')
          .replace(',', '.')
          .replace(/[–—]/g, '-')
          .replace(/[€$]/g, '');
        
        if (isParens) {
          cleanValue = '-' + cleanValue.replace(/[()]/g, '');
        }
        
        num = parseFloat(cleanValue);
      }
      
      if (!isNaN(num)) {
        const isMoney = header.toLowerCase().match(/ce|ce2025|inductor|romanent|total|preu|import/);
        return isMoney ? euroFormatter.format(num) : num.toLocaleString('es-ES');
      }
    }

    return String(value);
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full hover:border-blue-300 transition-all break-inside-avoid print:shadow-none print:border-slate-300 print:rounded-none">
      {/* Table Title Bar */}
      <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between print:bg-slate-100 print:border-b-2">
        <div className="flex items-center space-x-2 overflow-hidden">
          <div className="p-1 bg-blue-600 rounded text-white print:hidden flex-shrink-0">
            <TableIcon size={12} />
          </div>
          <h3 className="text-[11px] font-black text-slate-900 tracking-tight uppercase truncate">
            {section.title}
          </h3>
        </div>
        
        {section.date && (
          <div className="flex items-center space-x-1 ml-2 flex-shrink-0 px-2 py-0.5 bg-blue-50 border border-blue-100 rounded-md">
            <Calendar size={10} className="text-blue-600" />
            <span className="text-[9px] font-bold text-blue-700">{section.date}</span>
          </div>
        )}
      </div>

      {/* Table Data */}
      <div className="p-0 flex-1 overflow-x-auto">
        <table className="w-full text-left text-[10px] border-collapse min-w-full">
          <thead className="bg-slate-50 text-slate-500 uppercase text-[9px] font-bold sticky top-0 z-10 print:bg-slate-200 print:text-black">
            <tr>
              {section.headers.map((h, i) => {
                const isCentered = shouldCenterHeader(h);
                return (
                  <th key={i} className={`px-3 py-1.5 border-b border-slate-100 whitespace-nowrap ${isCentered ? 'text-center' : 'text-left'}`}>
                    {h}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {section.data.map((row, i) => (
              <tr key={i} className="hover:bg-blue-50/30 transition-colors print:hover:bg-transparent">
                {section.headers.map((h, j) => {
                  const isNumeric = section.summary.numericColumns.includes(h);
                  const isCentered = shouldCenterHeader(h);
                  const isNegative = isNegativeValue(row[h]);
                  
                  let alignment = 'text-left';
                  if (isNumeric) {
                    alignment = 'text-right font-mono';
                  } else if (isCentered) {
                    alignment = 'text-center';
                  }

                  return (
                    <td 
                      key={j} 
                      className={`px-3 py-1 border-r border-slate-50 last:border-r-0 whitespace-nowrap ${alignment} ${isNegative ? 'text-red-600 font-bold' : 'text-slate-700 font-medium'}`}
                    >
                      {formatCell(row[h], h, isNumeric)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DashboardCard;
