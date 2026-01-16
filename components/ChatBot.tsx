
import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, X, MessageSquare, Loader2, User, Sparkles } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { ExcelData } from '../types';

interface ChatBotProps {
  excelData: ExcelData | null;
}

interface Message {
  role: 'user' | 'model';
  text: string;
}

const ChatBot: React.FC<ChatBotProps> = ({ excelData }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: 'Hola! Sóc el teu assistent d\'Inductors. Puc ajudar-te a analitzar les dades de l\'Excel que has carregat. Què vols saber?' }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsTyping(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      // Prepare the context for the AI
      const dataContext = excelData ? {
        fileName: excelData.fileName,
        date: excelData.dataDate,
        tables: excelData.sections.map(s => ({
          title: s.title,
          rowCount: s.summary.rowCount,
          columns: s.headers,
          sampleData: s.data.slice(0, 5) // Send only a sample to keep tokens low
        }))
      } : "No hi ha dades carregades encara.";

      const prompt = `
        Ets un expert en anàlisi de dades industrials i gestió d'inductors.
        L'usuari ha carregat un fitxer Excel amb la següent informació resumida:
        ${JSON.stringify(dataContext)}

        Respon la següent pregunta de l'usuari de forma concisa i professional en català:
        "${userMessage}"
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      const aiText = response.text || "Ho sento, no he pogut processar la resposta.";
      setMessages(prev => [...prev, { role: 'model', text: aiText }]);
    } catch (error) {
      console.error("Error AI:", error);
      setMessages(prev => [...prev, { role: 'model', text: "S'ha produït un error en connectar amb el cervell d'IA. Verifica la teva connexió." }]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <>
      {/* Chat Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:bg-blue-700 hover:scale-110 transition-all z-50 group"
      >
        {isOpen ? <X size={24} /> : <MessageSquare size={24} />}
        {!isOpen && (
          <span className="absolute right-full mr-4 px-3 py-1.5 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            Pregunta a l'IA
          </span>
        )}
      </button>

      {/* Chat Window */}
      <div className={`fixed bottom-24 right-6 w-[380px] h-[550px] bg-white rounded-3xl shadow-2xl z-50 flex flex-col overflow-hidden border border-slate-200 transition-all duration-300 origin-bottom-right ${isOpen ? 'scale-100 opacity-100' : 'scale-0 opacity-0 pointer-events-none'}`}>
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
              <Sparkles size={20} className="text-white" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-tight">Assistent d'IA</h3>
              <div className="flex items-center space-x-1">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="text-[9px] text-slate-400 font-bold uppercase">En línia</span>
              </div>
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] p-3.5 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
                msg.role === 'user' 
                ? 'bg-blue-600 text-white rounded-tr-none font-medium' 
                : 'bg-white text-slate-800 border border-slate-200 rounded-tl-none font-medium'
              }`}>
                {msg.text}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-200 p-3.5 rounded-2xl rounded-tl-none">
                <Loader2 size={16} className="text-blue-500 animate-spin" />
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 bg-white border-t border-slate-100">
          <div className="relative flex items-center">
            <input
              type="text"
              placeholder={excelData ? "Pregunta sobre les dades..." : "Carrega un Excel primer..."}
              disabled={!excelData || isTyping}
              className="w-full bg-slate-100 border-none rounded-xl py-3 pl-4 pr-12 text-sm focus:ring-2 focus:ring-blue-500/20 outline-none font-medium disabled:opacity-50"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isTyping || !excelData}
              className="absolute right-2 p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-lg shadow-blue-600/20"
            >
              <Send size={16} />
            </button>
          </div>
          <p className="text-[9px] text-slate-400 text-center mt-3 uppercase font-bold tracking-widest">
            Alimentat per Gemini 3 Pro • Processament Híbrid
          </p>
        </div>
      </div>
    </>
  );
};

export default ChatBot;
