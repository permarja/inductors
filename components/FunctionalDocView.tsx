
import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { ExcelData } from '../types';
import { FileText, Loader2, Sparkles, Printer, AlertCircle, RefreshCw, BookOpen, Network } from 'lucide-react';

interface FunctionalDocViewProps {
  excelData: ExcelData;
}

const FunctionalDocView: React.FC<FunctionalDocViewProps> = ({ excelData }) => {
  const [documentation, setDocumentation] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const generateDocumentation = async () => {
    setLoading(true);
    setError(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const context = {
        appPurpose: "Eina de seguiment d'inductors per al servei de gestió econòmica.",
        fileName: excelData.fileName,
        referenceDate: excelData.dataDate,
        tablesDetected: excelData.sections.map(s => ({
          title: s.title,
          date: s.date,
          cols: s.headers,
          rowCount: s.data.length
        })),
        dynamicPrefix: excelData.executionTitlePrefix
      };

      const prompt = `
        Ets un redactor tècnic i analista de sistemes expert en finances públiques i gestió econòmica. 
        Crea un DOCUMENT FUNCIONAL PROFESSIONAL per a l'aplicació "SGE Inductors".
        
        Dades de context: ${JSON.stringify(context)}

        El document ha de tenir l'estructura següent (en català):
        
        1. INTRODUCCIÓ: Propòsit de l'eina i context del fitxer actual (${excelData.fileName}).
        
        2. ESTRUCTURA DE LES DADES: Resum de les taules detectades. Agrupa-les per temàtica si és possible.
        
        3. RELACIÓ ENTRE TAULES (CRUCIAL): Explica com es connecten les diferents taules entre si. 
           - Identifica si hi ha una taula principal de "Resum" o "Total" que consolida les altres.
           - Explica com el camp "Client" actua com a eix vertebrador entre les seccions.
           - Analitza si la numeració dels títols (ex: 1.1, 1.2) indica una jerarquia de dades.
           - Descriu com les dades temporals (dates d'inductors) permeten fer el seguiment evolutiu.
        
        4. CONCEPTES CLAU: Explicació de què signifiquen les columnes "CE" (Crèdit Executat/Disponible), "Inductor" (Consum real o previst) i "Romanent" (Saldo pendent).
        
        5. FUNCIONALITATS DE L'APP: Explica com el Dashboard, la Comparativa i l'Execució ajuden a la gestió diària.
        
        6. CONCLUSIONS I RECOMANACIONS: Valor afegit d'aquest anàlisi.

        Fes servir un to formal, professional i estructurat. Utilitza Markdown (negretes, llistes, títols).
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      setDocumentation(response.text || "No s'ha pogut generar la documentació.");
    } catch (err) {
      console.error(err);
      setError("No s'ha pogut connectar amb l'IA per generar el document.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateDocumentation();
  }, [excelData.id]);

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center space-y-4 py-20 bg-white rounded-3xl border border-slate-200">
        <div className="relative">
          <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
          <Sparkles className="absolute -top-2 -right-2 text-amber-400 w-6 h-6 animate-pulse" />
        </div>
        <div className="text-center">
          <p className="text-slate-900 font-black uppercase tracking-widest text-sm">Analitzant relacions i redactant dossier...</p>
          <p className="text-slate-500 text-[10px] font-bold uppercase mt-2">Connectant {excelData.sections.length} taules de dades</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center space-y-6 py-20 bg-white rounded-3xl border border-red-100 text-center px-8">
        <AlertCircle className="w-16 h-16 text-red-500" />
        <div>
          <h3 className="text-xl font-black text-slate-900 uppercase">Error de generació</h3>
          <p className="text-slate-500 text-sm mt-2">{error}</p>
        </div>
        <button 
          onClick={generateDocumentation}
          className="flex items-center space-x-2 px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-xs uppercase hover:bg-blue-600 transition-all"
        >
          <RefreshCw size={14} />
          <span>Reintentar</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-700 pb-20">
      {/* Header Dossier */}
      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6 print:border-none print:shadow-none">
        <div className="flex items-center space-x-5">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-600/20">
            <BookOpen size={32} />
          </div>
          <div>
            <div className="flex items-center space-x-2 mb-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-blue-600">Documentació Tècnica-Funcional</span>
              <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tight">Anàlisi Relacional IA</span>
            </div>
            <h2 className="text-3xl font-black tracking-tighter uppercase text-slate-900">Guia de Seguiment Inductors</h2>
            <p className="text-slate-500 text-[11px] font-medium italic mt-1">Anàlisi estructural del fitxer: {excelData.fileName}</p>
          </div>
        </div>
        <button 
          onClick={() => window.print()}
          className="flex items-center space-x-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-black text-xs uppercase tracking-tight transition-all active:scale-95 print:hidden"
        >
          <Printer size={16} />
          <span>Imprimir Dossier</span>
        </button>
      </div>

      {/* Document Content */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-10 md:p-16 max-w-5xl mx-auto print:p-0 print:border-none print:shadow-none">
        <div className="prose prose-slate max-w-none prose-sm sm:prose-base prose-headings:font-black prose-headings:uppercase prose-headings:tracking-tighter prose-headings:text-slate-900 prose-p:text-slate-600 prose-p:leading-relaxed prose-li:text-slate-600">
          {documentation.split('\n').map((line, i) => {
            if (line.startsWith('# ')) return <h1 key={i} className="text-4xl mt-12 mb-6 border-b-4 border-blue-600 pb-4 inline-block">{line.replace('# ', '')}</h1>;
            if (line.startsWith('## ')) {
                const isRelation = line.toLowerCase().includes('relació');
                return (
                  <h2 key={i} className={`text-2xl mt-10 mb-4 flex items-center ${isRelation ? 'text-blue-600' : 'text-slate-800'}`}>
                    <span className={`w-2 h-6 rounded-full mr-3 ${isRelation ? 'bg-blue-600 animate-pulse' : 'bg-slate-400'}`}></span>
                    {line.replace('## ', '')}
                  </h2>
                );
            }
            if (line.startsWith('### ')) return <h3 key={i} className="text-lg mt-8 mb-3 font-black text-slate-800">{line.replace('### ', '')}</h3>;
            if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 mb-2 list-disc list-outside">{line.substring(2)}</li>;
            if (line.trim() === '') return <div key={i} className="h-4"></div>;
            
            // Format bold text
            const parts = line.split(/(\*\*.*?\*\*)/);
            return (
              <p key={i} className="mb-4">
                {parts.map((part, pi) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return <strong key={pi} className="text-slate-900 font-black">{part.slice(2, -2)}</strong>;
                  }
                  return part;
                })}
              </p>
            );
          })}
        </div>
        
        <div className="mt-16 pt-8 border-t border-slate-100 flex items-center justify-between text-slate-400">
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-slate-100 rounded flex items-center justify-center font-black text-[8px]">IN</div>
            <span className="text-[9px] font-bold uppercase tracking-widest">SGE Inductors Pro Version</span>
          </div>
          <span className="text-[9px] font-medium italic">Generat amb intel·ligència artificial el {new Date().toLocaleDateString()}</span>
        </div>
      </div>
    </div>
  );
};

export default FunctionalDocView;
