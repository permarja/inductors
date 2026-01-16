
import * as XLSX from 'xlsx';
import { TableSection, ExcelData } from '../types';

/**
 * Normalizes a string for comparison (uppercase, removes symbols, accents, etc.)
 */
const normalizeString = (str: string): string => {
  return str
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove accents
    .replace(/[^A-Z0-9\s]/g, " ") // Replace symbols with spaces
    .replace(/\s+/g, " ") // Collapse spaces
    .trim();
};

/**
 * Formats an Excel cell value as a date string (DD/MM/YYYY)
 */
const formatExcelDate = (value: any): string => {
  if (value === null || value === undefined) return '';
  
  // Case 1: Already a Date object
  if (value instanceof Date) {
    return value.toLocaleDateString('es-ES');
  }
  
  // Case 2: Numeric serial date from Excel (e.g. 45345)
  if (typeof value === 'number' && value > 30000) {
    const d = new Date((value - 25569) * 86400 * 1000);
    return d.toLocaleDateString('es-ES');
  }
  
  // Case 3: String
  const str = String(value).trim();
  // If it's just a placeholder or empty
  if (!str || str === '-' || str === '0') return '';
  
  return str;
};

/**
 * Finds the best date match for a section title based on the inductor map.
 */
const findBestDateMatch = (title: string, map: Record<string, string>): string | null => {
  const normalizedTitle = normalizeString(title);
  // Remove numeric prefixes like "1.1 -"
  const cleanTitle = normalizedTitle.replace(/^\d+(\.\d+)*\s*[\-\s]*/, "").trim();
  
  let bestMatch: string | null = null;
  let highestScore = 0;

  for (const [key, date] of Object.entries(map)) {
    const normalizedKey = normalizeString(key);
    
    // Exact matches are priority
    if (cleanTitle === normalizedKey || normalizedTitle === normalizedKey) {
      return date;
    }

    // Inclusion matching
    if (normalizedTitle.includes(normalizedKey) || normalizedKey.includes(normalizedTitle)) {
      const score = Math.min(normalizedKey.length, normalizedTitle.length);
      if (score > highestScore) {
        highestScore = score;
        bestMatch = date;
      }
    }

    // Word overlap matching
    const titleWords = normalizedTitle.split(' ').filter(w => w.length > 2);
    const keyWords = normalizedKey.split(' ').filter(w => w.length > 2);
    let overlap = 0;
    titleWords.forEach(tw => { if (keyWords.includes(tw)) overlap++; });
    
    if (overlap > 0) {
      const score = overlap * 10;
      if (score > highestScore) {
        highestScore = score;
        bestMatch = date;
      }
    }
  }

  return bestMatch;
};

/**
 * Parses an Excel file and extracts tables with a greedy detection algorithm.
 */
export const parseExcelFile = async (file: File): Promise<ExcelData> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true, cellNF: true });
        
        const inductorDatesMap: Record<string, string> = {};
        let globalDataDate = '';
        let executionTitlePrefix = '';

        // 1. EXTRACT GLOBAL DATE AND TITLE PREFIX FROM "Resum inductors" (Cells Q2 and O2)
        const resumSheetName = workbook.SheetNames.find(name => {
          const norm = normalizeString(name);
          return norm.includes("RESUM") && norm.includes("INDUCTORS");
        });
        
        if (resumSheetName) {
          const resumSheet = workbook.Sheets[resumSheetName];
          
          // Q2: Data global de referència
          const q2Cell = resumSheet['Q2'];
          if (q2Cell && q2Cell.v !== undefined) {
            globalDataDate = formatExcelDate(q2Cell.v);
          }

          // O2: Prefix dinàmic per als títols de l'aplicació (Nou requeriment: O2 en lloc d'O4)
          const o2Cell = resumSheet['O2'];
          if (o2Cell && o2Cell.v !== undefined) {
            executionTitlePrefix = String(o2Cell.v).trim();
          }
        }

        // 2. EXTRACT INDIVIDUAL DATES FROM "Actualització d'inductors" (Col A -> Col B)
        const updateSheetName = workbook.SheetNames.find(name => {
          const norm = normalizeString(name);
          return norm.includes("ACTUALITZACIO") && norm.includes("INDUCTORS");
        });

        if (updateSheetName) {
          const updateSheet = workbook.Sheets[updateSheetName];
          const updateRows = XLSX.utils.sheet_to_json(updateSheet, { header: 1 }) as any[][];
          
          updateRows.forEach((row) => {
            if (row && row.length >= 2) {
              const inductorName = String(row[0] || '').trim(); // Column A
              const dateValue = row[1]; // Column B
              const formattedDate = formatExcelDate(dateValue);
              
              if (inductorName && formattedDate) {
                inductorDatesMap[inductorName] = formattedDate;
              }
            }
          });
        }

        // 3. PROCESS TABLES
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        if (!worksheet) {
          throw new Error("No s'ha trobat cap pestanya amb dades a processar.");
        }

        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
        const sections: TableSection[] = [];
        const processed = new Set<string>();
        
        const sectionHeaderPattern = /^\d+(\.\d+)*(\.?-|\s-)/;
        const keywords = ['CLIENT', 'CE', 'CE2025', 'CE 2025', 'INDUCTOR', 'TOTAL', 'TRANSFORMACIÓ'];

        for (let R = range.s.r; R <= range.e.r; ++R) {
          for (let C = range.s.c; C <= range.e.c; ++C) {
            const cellAddress = XLSX.utils.encode_cell({ r: R, c: C });
            if (processed.has(cellAddress)) continue;

            const cell = worksheet[cellAddress];
            if (!cell || cell.v === undefined || cell.v === null) continue;

            const cellValue = String(cell.v).trim();
            const upperValue = cellValue.toUpperCase();

            const isNumberedTitle = sectionHeaderPattern.test(cellValue);
            const isKeywordTitle = keywords.some(k => upperValue.startsWith(k)) && cellValue.length < 60;
            
            const nextRowAddr = XLSX.utils.encode_cell({ r: R + 1, c: C });
            const nextRowCell = worksheet[nextRowAddr];
            const hasHeadersBelow = nextRowCell && nextRowCell.v !== undefined && (
              String(nextRowCell.v).toLowerCase().includes('client') || 
              String(nextRowCell.v).toLowerCase().includes('094') ||
              String(nextRowCell.v).toLowerCase().includes('k96')
            );

            if (isNumberedTitle || isKeywordTitle || hasHeadersBelow) {
              const title = cellValue;
              let headerRow = (isKeywordTitle && !hasHeadersBelow && !isNumberedTitle) ? R : R + 1;
              
              if (isNumberedTitle && !hasHeadersBelow) {
                const r2Addr = XLSX.utils.encode_cell({ r: R + 2, c: C });
                const r2 = worksheet[r2Addr];
                if (r2 && r2.v !== undefined && String(r2.v).toLowerCase().includes('client')) {
                  headerRow = R + 2;
                }
              }

              const headers: string[] = [];
              let colOffset = 0;
              while (true) {
                const hAddr = XLSX.utils.encode_cell({ r: headerRow, c: C + colOffset });
                const hCell = worksheet[hAddr];
                if (!hCell || hCell.v === null || hCell.v === undefined || String(hCell.v).trim() === '') break;
                
                let hText = String(hCell.v).trim();
                if (hText.toLowerCase() === 'client administratiu') hText = 'CLIENT';
                headers.push(hText);
                colOffset++;
                processed.add(hAddr);
              }

              if (headers.length > 0) {
                const tableData: any[] = [];
                let rowOffset = 1;
                
                while (true) {
                  const currentRow = headerRow + rowOffset;
                  if (currentRow > range.e.r) break;

                  let rowHasData = false;
                  for(let i=0; i < headers.length; i++) {
                    const cAddr = XLSX.utils.encode_cell({ r: currentRow, c: C + i });
                    const cVal = worksheet[cAddr];
                    if (cVal && cVal.v !== null && cVal.v !== undefined && String(cVal.v).trim() !== '') {
                      rowHasData = true;
                      break;
                    }
                  }

                  if (!rowHasData) break;
                  
                  const firstColAddr = XLSX.utils.encode_cell({ r: currentRow, c: C });
                  const firstColCell = worksheet[firstColAddr];
                  if (firstColCell && sectionHeaderPattern.test(String(firstColCell.v))) break;

                  const rowObj: any = {};
                  headers.forEach((h, idx) => {
                    const addr = XLSX.utils.encode_cell({ r: currentRow, c: C + idx });
                    const dataCell = worksheet[addr];
                    rowObj[h] = dataCell && dataCell.v !== undefined ? dataCell.v : null;
                    processed.add(addr);
                  });
                  
                  tableData.push(rowObj);
                  rowOffset++;
                }

                if (tableData.length > 0) {
                  const matchedDate = findBestDateMatch(title, inductorDatesMap);

                  sections.push(finalizeSection({
                    id: `section-${sections.length}-${Date.now()}`,
                    title,
                    headers,
                    data: tableData,
                    date: matchedDate || 'S/Data',
                    summary: { rowCount: 0, colCount: 0, numericColumns: [] }
                  }));
                }
              }
            }
          }
        }

        resolve({
          id: `${globalDataDate.replace(/\//g, '-') || 'no-date'}-${Date.now()}`,
          fileName: file.name,
          sections,
          dataDate: globalDataDate || 'Pendent Q2',
          executionTitlePrefix,
          uploadTimestamp: Date.now()
        });
      } catch (error) {
        console.error("Error al parsejar l'Excel:", error);
        reject(error);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};

const finalizeSection = (section: TableSection): TableSection => {
  const numericColumns = section.headers.filter(header => {
    if (!header) return false;
    const lowerH = header.toLowerCase();
    if (lowerH.includes('client')) return false;

    const values = section.data.map(row => row[header]).filter(v => v !== null && v !== undefined && v !== '');
    if (values.length === 0) return false;
    
    const numCount = values.filter(v => {
        if (typeof v === 'number') return true;
        if (typeof v === 'string') {
            const clean = v.replace(/\./g, '').replace(',', '.').replace(/[€$\s]/g, '').trim();
            return !isNaN(Number(clean)) && clean !== '';
        }
        return false;
    }).length;

    return numCount > values.length * 0.4;
  });

  return {
    ...section,
    summary: {
      rowCount: section.data.length,
      colCount: section.headers.length,
      numericColumns
    }
  };
};
