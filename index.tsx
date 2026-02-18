
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Home, 
  BookOpen, 
  Bolt, 
  Database, 
  MessageSquare, 
  Clock, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Search, 
  ChevronRight, 
  Trophy, 
  Volume2,
  Paperclip,
  X,
  FileText,
  Trash2
} from 'lucide-react';

// --- Types & Constants ---

const EXAM_DATE = new Date('2025-03-22T08:00:00');
const SUBJECTS = [
  { id: 'tax', name: 'Direito Tributário II', weight: 2.0, status: 'Crítico', color: 'text-red-400', tab: 'quiz' },
  { id: 'data', name: 'Fluência em Dados', weight: 1.5, status: 'Avançado', color: 'text-blue-400', tab: 'data' },
  { id: 'law', name: 'Legislação Est. PA', weight: 1.5, status: 'Memorizando', color: 'text-yellow-400', tab: 'flashcards' },
  { id: 'accounting', name: 'Contabilidade Geral', weight: 1.0, status: 'Revisão', color: 'text-green-400', tab: 'quiz' },
];

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  subject: string;
}

interface Flashcard {
  front: string;
  back: string;
  subject: string;
}

interface AttachedFile {
  name: string;
  type: string;
  data: string; // base64
  preview?: string;
}

interface AppStats {
  points: number;
  correctAnswers: number;
}

// --- AI Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Formatting Component ---

const FormattedText = ({ text, highlightColor = "text-yellow-500" }: { text: string, highlightColor?: string }) => {
  if (!text) return null;

  let cleaned = text
    .replace(/[#<>]/g, '') 
    .replace(/^[-*]\s+/gm, '') 
    .replace(/\n{3,}/g, '\n\n');

  const paragraphs = cleaned.split(/\n\n+/).filter(p => p.trim().length > 0);

  return (
    <div className="space-y-4">
      {paragraphs.map((para, i) => {
        const parts = para.split(/(\*\*.*?\*\*|\*.*?\*)/g);
        return (
          <p key={i} className="leading-relaxed">
            {parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={j} className={`${highlightColor} font-black`}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith('*') && part.endsWith('*')) {
                return <em key={j} className="italic text-slate-100">{part.slice(1, -1)}</em>;
              }
              return part;
            })}
          </p>
        );
      })}
    </div>
  );
};

// --- Helper Functions ---
const decodeBase64 = (base64: string) => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const playTTS = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Diga de forma clara e profissional: ${text}` }] }],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const audioData = decodeBase64(base64Audio);
      
      const dataInt16 = new Int16Array(audioData.buffer);
      const buffer = audioCtx.createBuffer(1, dataInt16.length, 24000);
      const channelData = buffer.getChannelData(0);
      for (let i = 0; i < dataInt16.length; i++) {
        channelData[i] = dataInt16[i] / 32768.0;
      }

      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(audioCtx.destination);
      source.start();
    }
  } catch (error) {
    console.error("TTS Error:", error);
  }
};

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = (reader.result as string).split(',')[1];
      resolve(base64String);
    };
    reader.onerror = error => reject(error);
  });
};

// --- Components ---

const Sidebar = ({ activeTab, setTab }: { activeTab: string, setTab: (t: string) => void }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <Home size={20} /> },
    { id: 'quiz', label: 'Simulados AI', icon: <BookOpen size={20} /> },
    { id: 'flashcards', label: 'Active Recall', icon: <Bolt size={20} /> },
    { id: 'data', label: 'Fluência em Dados', icon: <Database size={20} /> },
    { id: 'chat', label: 'Mentor Fiscal', icon: <MessageSquare size={20} /> },
  ];

  return (
    <aside className="fixed left-0 top-0 h-full w-64 bg-slate-900 border-r border-slate-800 p-6 hidden md:block z-50">
      <div className="mb-10">
        <h1 className="text-2xl font-black text-yellow-500 tracking-tighter flex items-center gap-2">
          SEFA MASTER <span className="bg-yellow-500 text-slate-900 text-[10px] px-1 rounded">PRO</span>
        </h1>
        <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest font-semibold">Analista Fazendário</p>
      </div>
      <nav className="space-y-2">
        {navItems.map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${
              activeTab === item.id 
                ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20' 
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
            }`}
          >
            {item.icon}
            <span className="font-medium">{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="absolute bottom-6 left-6 right-6 p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
        <div className="flex items-center gap-2 text-xs text-slate-400 mb-2">
          <Clock size={14} />
          <span>Faltam:</span>
        </div>
        <Countdown compact />
      </div>
    </aside>
  );
};

const Countdown = ({ compact = false }: { compact?: boolean }) => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = EXAM_DATE.getTime() - now;
      if (distance < 0) {
        setTimeLeft('DIA DA PROVA!');
        return;
      }
      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const mins = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      setTimeLeft(`${days}d ${hours}h ${mins}m`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return <div className={`font-black ${compact ? 'text-lg text-slate-200' : 'text-4xl text-slate-900'}`}>{timeLeft}</div>;
};

// --- View: Dashboard ---
const DashboardView = ({ setTab, stats, onReset }: { setTab: (t: string) => void, stats: AppStats, onReset: () => void }) => {
  const level = Math.floor(stats.points / 1000) + 1;
  const nextLevelProgress = (stats.points % 1000) / 10;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-yellow-500 to-orange-600 p-6 rounded-3xl shadow-xl shadow-yellow-500/10 relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="font-bold text-slate-900/70 uppercase text-xs tracking-widest mb-1">Contagem Regressiva</h3>
            <Countdown />
            <p className="text-slate-900/60 text-sm mt-2 font-medium">Prova FADESP: 22 de Março</p>
          </div>
          <Clock className="absolute -right-4 -bottom-4 text-slate-900/10" size={120} />
        </div>
        
        <div className="bg-slate-800 p-6 rounded-3xl border border-slate-700">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-400 uppercase text-xs tracking-widest">Nível de Auditor</h3>
            <span className="text-yellow-500 font-black text-sm">LVL {level}</span>
          </div>
          <div className="flex items-end gap-2 mb-4">
            <p className="text-4xl font-black text-slate-100">{stats.points}</p>
            <p className="text-sm text-slate-500 mb-1 font-bold">XP TOTAL</p>
          </div>
          <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden">
            <div className="bg-yellow-500 h-full transition-all duration-1000" style={{ width: `${nextLevelProgress}%` }}></div>
          </div>
          <p className="text-[10px] text-slate-500 mt-2 text-right uppercase font-bold">{1000 - (stats.points % 1000)} XP para o próximo nível</p>
        </div>

        <div className="bg-slate-800 p-6 rounded-3xl border border-slate-700">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-400 uppercase text-xs tracking-widest">Desempenho Geral</h3>
            <Trophy size={16} className="text-blue-400" />
          </div>
          <p className="text-3xl font-black text-slate-100">{stats.correctAnswers} <span className="text-lg text-slate-500 font-normal">Acertos</span></p>
          <div className="mt-6 flex justify-between items-center">
            <button 
              onClick={() => { if(confirm("Deseja realmente zerar seu progresso?")) onReset(); }}
              className="text-[10px] text-red-500 hover:text-red-400 flex items-center gap-1 font-bold uppercase tracking-widest"
            >
              <Trash2 size={12} /> Resetar Progresso
            </button>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 overflow-hidden relative">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <Database size={120} />
        </div>
        <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
          <CheckCircle2 className="text-yellow-500" />
          Módulos de Estudo Personalizados
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-slate-500 text-xs uppercase tracking-widest border-b border-slate-700">
                <th className="pb-4 font-semibold">Disciplina</th>
                <th className="pb-4 font-semibold">Peso</th>
                <th className="pb-4 font-semibold">Status</th>
                <th className="pb-4 font-semibold">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700">
              {SUBJECTS.map((sub, i) => (
                <tr key={i} className="group hover:bg-slate-750 transition-colors">
                  <td className="py-5 font-bold text-slate-100">{sub.name}</td>
                  <td className="py-5 text-slate-400">Peso {sub.weight.toFixed(1)}</td>
                  <td className="py-5">
                    <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase border ${sub.color} border-current/20 bg-current/5`}>
                      {sub.status}
                    </span>
                  </td>
                  <td className="py-5">
                    <button 
                      onClick={() => setTab(sub.tab)}
                      className="text-yellow-500 hover:text-yellow-400 font-bold text-xs flex items-center gap-1 group-hover:translate-x-1 transition-transform"
                    >
                      ESTUDAR <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// --- View: AI Quiz ---
const QuizView = ({ onCorrect }: { onCorrect: () => void }) => {
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);

  const generateQuestion = async () => {
    setLoading(true);
    setSelected(null);
    setShowExplanation(false);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: "Gere uma questão inédita e desafiadora de múltipla escolha para o concurso da SEFA-PA, cargo Analista Fazendário, estilo banca FADESP. IMPORTANTE: A questão DEVE conter exatamente 5 alternativas (A, B, C, D, E). Os temas devem ser: Direito Tributário II, Legislação Estadual do Pará (RICMS-PA), Contabilidade ou Fluência em Dados. Explicação deve ser clara, formatada com **negrito** para palavras-chaves e dividida em parágrafos, sem usar símbolos como # ou --. Retorne um JSON com: question (string), options (array de exatamente 5 strings), correctIndex (number de 0 a 4), explanation (string baseada na lei/conceito) e subject (string).",
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
              subject: { type: Type.STRING }
            },
            required: ["question", "options", "correctIndex", "explanation", "subject"]
          }
        }
      });
      const data = JSON.parse(response.text);
      setQuestion(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (!question) generateQuestion(); }, []);

  const handleSelect = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    setShowExplanation(true);
    if (idx === question?.correctIndex) {
      onCorrect();
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-3xl font-black flex items-center gap-3">
          Simulador <span className="text-yellow-500">AI</span>
        </h2>
        <button 
          onClick={generateQuestion} 
          disabled={loading}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 px-4 py-2 rounded-xl border border-slate-700 transition-all disabled:opacity-50"
        >
          {loading ? <RefreshCw className="animate-spin" size={18} /> : <RefreshCw size={18} />}
          Próxima Questão
        </button>
      </div>

      {loading ? (
        <div className="bg-slate-800 p-12 rounded-3xl border border-slate-700 text-center space-y-4 shadow-xl">
          <div className="flex justify-center"><RefreshCw className="animate-spin text-yellow-500" size={48} /></div>
          <p className="text-slate-400 animate-pulse font-medium italic">Elaborando questão FADESP de nível avançado...</p>
        </div>
      ) : question && (
        <div className="bg-slate-800 p-8 rounded-3xl border-l-4 border-yellow-500 shadow-2xl space-y-6">
          <div className="flex justify-between text-[10px] uppercase font-bold tracking-widest text-slate-500 border-b border-slate-700 pb-4">
            <span>Simulação Analista - 5 Opções</span>
            <span className="text-yellow-500">{question.subject}</span>
          </div>
          
          <p className="text-xl font-medium leading-relaxed text-slate-100">{question.question}</p>
          
          <div className="space-y-3">
            {question.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                disabled={selected !== null}
                className={`w-full text-left p-4 rounded-2xl border transition-all duration-300 flex items-center justify-between group ${
                  selected === i 
                    ? (i === question.correctIndex ? 'bg-green-500/10 border-green-500 text-green-400' : 'bg-red-500/10 border-red-500 text-red-400')
                    : selected !== null && i === question.correctIndex
                    ? 'bg-green-500/10 border-green-500 text-green-400'
                    : 'bg-slate-900 border-slate-700 hover:border-slate-500 text-slate-300'
                }`}
              >
                <span className="flex-1">
                  <span className="font-bold mr-3 opacity-50">{String.fromCharCode(65 + i)})</span>
                  {opt}
                </span>
                {selected === i && (
                  i === question.correctIndex ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />
                )}
              </button>
            ))}
          </div>

          {showExplanation && (
            <div className="mt-8 p-6 bg-slate-900/50 rounded-2xl border border-slate-700 animate-in slide-in-from-bottom-4 duration-500">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-bold text-yellow-500 flex items-center gap-2">
                  <Search size={16} /> Fundamentação Estratégica:
                </h4>
                <button 
                  onClick={() => playTTS(question.explanation)}
                  className="text-slate-500 hover:text-white transition-colors p-1"
                >
                  <Volume2 size={16} />
                </button>
              </div>
              <FormattedText text={question.explanation} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// --- View: Flashcards ---
const FlashcardsView = () => {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchCards = async () => {
    setLoading(true);
    setFlipped(false);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: "Gere 5 flashcards técnicos para o concurso da SEFA-PA. Foque em prazos, alíquotas e definições legais. Formato JSON: array de objetos {front, back, subject}.",
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                front: { type: Type.STRING },
                back: { type: Type.STRING },
                subject: { type: Type.STRING }
              },
              required: ["front", "back", "subject"]
            }
          }
        }
      });
      setCards(JSON.parse(response.text));
      setCurrentIndex(0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCards(); }, []);

  const nextCard = () => {
    if (currentIndex === cards.length - 1) {
      fetchCards();
    } else {
      setFlipped(false);
      setTimeout(() => setCurrentIndex(prev => prev + 1), 150);
    }
  };

  if (loading) return (
    <div className="text-center py-20 text-slate-500">
      <RefreshCw className="animate-spin mx-auto mb-4 text-yellow-500" size={48} />
      <p className="font-bold tracking-widest uppercase text-xs">Atualizando banco de revisão...</p>
    </div>
  );

  return (
    <div className="max-w-md mx-auto space-y-8 text-center px-4">
      <h2 className="text-3xl font-black text-yellow-500 uppercase tracking-widest">Flashcards AI</h2>
      
      <div className="relative h-80 w-full perspective-1000">
        <div 
          onClick={() => setFlipped(!flipped)}
          className={`relative w-full h-full transition-transform duration-700 transform-style-3d cursor-pointer ${flipped ? 'rotate-y-180' : ''}`}
        >
          <div className="absolute inset-0 bg-slate-800 border-2 border-slate-700 rounded-3xl flex flex-col items-center justify-center p-8 text-xl shadow-2xl backface-hidden">
            <span className="text-[10px] uppercase tracking-widest text-yellow-500 font-bold mb-4 bg-yellow-500/10 px-3 py-1 rounded-full">{cards[currentIndex].subject}</span>
            <p className="text-slate-100 font-medium leading-relaxed">{cards[currentIndex].front}</p>
          </div>
          <div className="absolute inset-0 bg-yellow-500 text-slate-900 rounded-3xl flex flex-col items-center justify-center p-8 text-xl font-bold rotate-y-180 backface-hidden shadow-2xl">
            <div className="text-left w-full overflow-y-auto max-h-full">
              <FormattedText text={cards[currentIndex].back} highlightColor="text-slate-950" />
            </div>
            <button 
              onClick={(e) => { e.stopPropagation(); nextCard(); }} 
              className="mt-6 bg-slate-900 text-white text-xs px-6 py-3 rounded-xl hover:scale-105 transition-all font-bold"
            >
              PRÓXIMO
            </button>
          </div>
        </div>
      </div>

      <div className="flex justify-center gap-2">
        {cards.map((_, i) => (
          <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${i === currentIndex ? 'w-8 bg-yellow-500' : 'w-2 bg-slate-700'}`}></div>
        ))}
      </div>
    </div>
  );
};

// --- View: Data Fluency ---
const DataView = () => {
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState('');

  const explainConcept = async (concept: string) => {
    setLoading(true);
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Explique o conceito técnico de "${concept}" para SEFA-PA. Use **negrito** e parágrafos claros.`,
      });
      setResult(response.text);
    } catch (e) {
      setResult("Erro na conexão.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 shadow-xl overflow-hidden relative">
        <h2 className="text-3xl font-black mb-2 relative z-10">Fluência em <span className="text-blue-400">Dados</span></h2>
        <Database size={150} className="absolute -right-10 -bottom-10 text-slate-700 opacity-20 rotate-12" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <h3 className="font-bold text-slate-300 uppercase text-xs tracking-widest px-2">Topicos Quentes</h3>
          {['SQL Joins', 'Pandas Aggregations', 'Normalização DB', 'Machine Learning'].map(topic => (
            <button 
              key={topic}
              onClick={() => explainConcept(topic)}
              className="w-full text-left p-4 bg-slate-800 border border-slate-700 rounded-2xl hover:border-blue-500 transition-all flex justify-between"
            >
              <span className="text-slate-200 font-semibold">{topic}</span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>

        <div className="md:col-span-2 bg-slate-900 border border-slate-700 rounded-3xl p-8 min-h-[400px]">
          {loading ? (
             <div className="animate-pulse space-y-4">
               <div className="h-4 bg-slate-800 rounded w-3/4"></div>
               <div className="h-4 bg-slate-800 rounded w-full"></div>
             </div>
          ) : result ? (
            <FormattedText text={result} highlightColor="text-blue-400" />
          ) : (
             <div className="h-full flex items-center justify-center text-slate-500">Selecione um tópico acima.</div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- View: Chat Mentor ---
const ChatView = () => {
  const [messages, setMessages] = useState<{ role: 'user' | 'bot', text: string, file?: AttachedFile }[]>(() => {
    const saved = localStorage.getItem('sefa_chat_history');
    return saved ? JSON.parse(saved) : [
      { role: 'bot', text: 'Saudações, futuro Auditor! Sou seu Mentor Fiscal AI. O que vamos vencer hoje?' }
    ];
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pendingFile, setPendingFile] = useState<AttachedFile | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem('sefa_chat_history', JSON.stringify(messages));
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const data = await fileToBase64(file);
      const attached: AttachedFile = {
        name: file.name,
        type: file.type,
        data: data,
        preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
      };
      setPendingFile(attached);
    }
  };

  const sendMessage = async () => {
    if ((!input.trim() && !pendingFile) || loading) return;
    
    const userMsg = input;
    const currentFile = pendingFile;
    
    setInput('');
    setPendingFile(null);
    setMessages(prev => [...prev, { role: 'user', text: userMsg, file: currentFile || undefined }]);
    setLoading(true);

    try {
      const parts: any[] = [];
      if (currentFile) {
        parts.push({
          inlineData: {
            data: currentFile.data,
            mimeType: currentFile.type
          }
        });
      }
      parts.push({ text: `Você é um mentor para SEFA-PA. Responda de forma clara, intuitiva e use **negrito** para destacar conceitos fundamentais. Pergunta: ${userMsg || "Analise o anexo."}` });

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts }
      });
      
      setMessages(prev => [...prev, { role: 'bot', text: response.text }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'bot', text: 'Erro na conexão com o servidor de legislação.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-[75vh] flex flex-col bg-slate-800 rounded-3xl border border-slate-700 shadow-2xl overflow-hidden">
      <div className="p-4 bg-slate-900 border-b border-slate-700 flex items-center justify-between">
        <h3 className="font-bold text-slate-100 flex items-center gap-2"><MessageSquare size={18} /> Auditor AI Advisor</h3>
        <button onClick={() => setMessages([{ role: 'bot', text: 'Chat resetado.' }])} className="text-[10px] text-slate-500 uppercase font-bold">Limpar Chat</button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-5 rounded-3xl shadow-sm ${
              m.role === 'user' ? 'bg-yellow-500 text-slate-900 rounded-tr-none' : 'bg-slate-900 text-slate-200 border border-slate-700 rounded-tl-none'
            }`}>
              {m.file && (
                <div className="mb-4 bg-slate-800/50 p-3 rounded-2xl flex items-center gap-3">
                  {m.file.preview ? <img src={m.file.preview} className="w-12 h-12 object-cover rounded" /> : <FileText size={24} />}
                  <span className="text-xs truncate max-w-[100px]">{m.file.name}</span>
                </div>
              )}
              <FormattedText text={m.text} highlightColor={m.role === 'user' ? 'text-slate-950' : 'text-yellow-500'} />
            </div>
          </div>
        ))}
        {loading && <div className="text-xs text-slate-500 italic animate-pulse">Pensando estrategicamente...</div>}
        <div ref={scrollRef} />
      </div>

      <div className="p-4 bg-slate-900 border-t border-slate-700">
        {pendingFile && (
          <div className="mb-2 bg-slate-800 p-2 rounded-xl flex items-center justify-between text-xs">
            <span>📎 {pendingFile.name}</span>
            <button onClick={() => setPendingFile(null)}><X size={14} /></button>
          </div>
        )}
        <div className="flex gap-2">
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*,application/pdf" />
          <button onClick={() => fileInputRef.current?.click()} className="bg-slate-800 p-3 rounded-xl border border-slate-700"><Paperclip size={20} /></button>
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Pergunte ao mentor..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 text-sm focus:border-yellow-500 outline-none"
          />
          <button onClick={sendMessage} className="bg-yellow-500 text-slate-900 px-6 rounded-xl font-black text-sm">ENVIAR</button>
        </div>
      </div>
    </div>
  );
};

// --- App Container ---

const App = () => {
  const [activeTab, setTab] = useState(() => {
    return localStorage.getItem('sefa_active_tab') || 'dashboard';
  });

  const [stats, setStats] = useState<AppStats>(() => {
    const saved = localStorage.getItem('sefa_stats');
    return saved ? JSON.parse(saved) : { points: 0, correctAnswers: 0 };
  });

  useEffect(() => {
    localStorage.setItem('sefa_active_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('sefa_stats', JSON.stringify(stats));
  }, [stats]);

  const addPoint = () => {
    setStats(prev => ({
      points: prev.points + 50,
      correctAnswers: prev.correctAnswers + 1
    }));
  };

  const resetProgress = () => {
    setStats({ points: 0, correctAnswers: 0 });
    localStorage.removeItem('sefa_chat_history');
    setTab('dashboard');
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardView setTab={setTab} stats={stats} onReset={resetProgress} />;
      case 'quiz': return <QuizView onCorrect={addPoint} />;
      case 'flashcards': return <FlashcardsView />;
      case 'data': return <DataView />;
      case 'chat': return <ChatView />;
      default: return <DashboardView setTab={setTab} stats={stats} onReset={resetProgress} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Sidebar activeTab={activeTab} setTab={setTab} />
      
      {/* Mobile Nav Overlay */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800 p-4 flex justify-around items-center z-50">
         <button onClick={() => setTab('dashboard')} className={activeTab === 'dashboard' ? 'text-yellow-500' : 'text-slate-400'}><Home size={24} /></button>
         <button onClick={() => setTab('quiz')} className={activeTab === 'quiz' ? 'text-yellow-500' : 'text-slate-400'}><BookOpen size={24} /></button>
         <button onClick={() => setTab('flashcards')} className={activeTab === 'flashcards' ? 'text-yellow-500' : 'text-slate-400'}><Bolt size={24} /></button>
         <button onClick={() => setTab('data')} className={activeTab === 'data' ? 'text-yellow-500' : 'text-slate-400'}><Database size={24} /></button>
         <button onClick={() => setTab('chat')} className={activeTab === 'chat' ? 'text-yellow-500' : 'text-slate-400'}><MessageSquare size={24} /></button>
      </div>

      <main className="md:ml-64 p-6 md:p-12 pb-32 min-h-screen">
        <header className="mb-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">Plataforma SEFA PA Master</h2>
            <h1 className="text-3xl font-black text-slate-100">
              {activeTab === 'dashboard' && 'Minha Jornada'}
              {activeTab === 'quiz' && 'Questões Práticas'}
              {activeTab === 'flashcards' && 'Revisão Dinâmica'}
              {activeTab === 'data' && 'Fluência em Dados'}
              {activeTab === 'chat' && 'Mentor Fiscal'}
            </h1>
          </div>
          <div className="flex items-center gap-4 bg-slate-900 px-4 py-2 rounded-2xl border border-slate-800">
             <div className="text-right">
                <span className="block text-[10px] text-slate-500 font-bold uppercase">Progresso Salvo</span>
                <span className="text-sm font-black text-yellow-500">{stats.points} XP</span>
             </div>
             <Trophy size={20} className="text-yellow-500" />
          </div>
        </header>
        {renderContent()}
      </main>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-in { animation: fadeIn 0.4s ease-out; }
        .perspective-1000 { perspective: 1000px; }
        .transform-style-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
        .rotate-y-180 { transform: rotateY(180deg); }
        .bg-slate-750 { background-color: #1e293b; }
      `}</style>
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(<App />);
