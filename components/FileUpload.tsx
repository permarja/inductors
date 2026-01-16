
import React, { useState } from 'react';
import { Upload, FileSpreadsheet, Loader2 } from 'lucide-react';
import { parseExcelFile } from '../services/excelParser';
import { ExcelData } from '../types';

interface FileUploadProps {
  onDataLoaded: (data: ExcelData) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    try {
      const data = await parseExcelFile(file);
      onDataLoaded(data);
    } catch (err) {
      console.error(err);
      setError("Error al procesar el archivo Excel. Asegúrate de que el formato es correcto.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-slate-300 rounded-2xl bg-white hover:border-blue-400 transition-colors cursor-pointer group relative">
      <input
        type="file"
        accept=".xlsx, .xls"
        onChange={handleFileChange}
        className="absolute inset-0 opacity-0 cursor-pointer"
        disabled={loading}
      />
      
      {loading ? (
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
          <p className="text-slate-600 font-medium">Analizando documento...</p>
        </div>
      ) : (
        <>
          <div className="p-4 bg-blue-50 rounded-full mb-4 group-hover:bg-blue-100 transition-colors">
            <FileSpreadsheet className="w-12 h-12 text-blue-600" />
          </div>
          <h3 className="text-xl font-semibold text-slate-800 mb-2">Cargar archivo Excel</h3>
          <p className="text-slate-500 text-center max-w-sm mb-4">
            Sube tu fichero para generar automáticamente los cuadros de mando de cada tabla detectada.
          </p>
          <div className="flex items-center space-x-2 text-sm font-medium text-blue-600">
            <Upload size={16} />
            <span>Seleccionar archivo</span>
          </div>
        </>
      )}
      
      {error && (
        <p className="mt-4 text-red-500 text-sm font-medium">{error}</p>
      )}
    </div>
  );
};

export default FileUpload;
