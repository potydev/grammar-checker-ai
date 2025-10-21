'use client';

import { useState, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

interface Correction {
  type: string;
  original_word: string;
  suggested_word: string;
  explanation: string;
}

export default function Home() {
  const [inputText, setInputText] = useState('');
  const [correctedText, setCorrectedText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [language, setLanguage] = useState('English');
  const [activeTab, setActiveTab] = useState<'correct' | 'paraphrase'>('correct');

  const [history, setHistory] = useState<Array<{
    id: string;
    input_text: string;
    corrected_text: string;
    created_at: string;
  }>>([]);
  const [showHistory, setShowHistory] = useState(false);

  const heroRef = useRef(null);
  const editorRef = useRef(null);
  const suggestionsRef = useRef(null);

  useEffect(() => {
    // Hero animation
    gsap.fromTo(
      heroRef.current,
      { opacity: 0, y: -50 },
      { opacity: 1, y: 0, duration: 1.2, ease: 'power3.out' }
    );

    // Editor animation
    gsap.fromTo(
      editorRef.current,
      { opacity: 0, scale: 0.95 },
      { opacity: 1, scale: 1, duration: 1, delay: 0.3, ease: 'power3.out' }
    );

    // Load history
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('grammar_checks')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      setHistory(data || []);
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const checkGrammar = async () => {
    if (!inputText.trim()) return;

    setIsLoading(true);
    setCorrectedText('');
    setCorrections([]);

    try {
      const genAI = new GoogleGenerativeAI(process.env.NEXT_PUBLIC_GEMINI_API_KEY!);
      const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const prompt = `You are a professional grammar checker. Analyze the following text and provide a corrected version with proper grammar, spelling, punctuation, and style improvements. Your response MUST be a valid JSON object with the following structure:
{
  "original_text": "${inputText}",
  "corrected_text": "<corrected text>",
  "corrections": [
    {
      "type": "<type of error: Grammar, Spelling, Punctuation, or Style>",
      "original_word": "<the original word or phrase>",
      "suggested_word": "<the suggested correction>",
      "explanation": "<brief explanation of the correction>"
    }
  ]
}
If there are no corrections, the 'corrections' array should be empty. Only return the JSON object, no additional text.

Text to analyze: ${inputText}`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      let responseText = response.text();
      
      // Clean up response text to extract JSON
      responseText = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      
      const parsedResponse = JSON.parse(responseText);

      setCorrectedText(parsedResponse.corrected_text);
      setCorrections(parsedResponse.corrections || []);

      // Animate suggestions
      if (parsedResponse.corrections && parsedResponse.corrections.length > 0) {
        setTimeout(() => {
          gsap.fromTo(
            suggestionsRef.current,
            { opacity: 0, x: 50 },
            { opacity: 1, x: 0, duration: 0.8, ease: 'power3.out' }
          );
        }, 100);
      }

      // Save to Supabase
      await supabase.from('grammar_checks').insert([
        {
          input_text: inputText,
          corrected_text: parsedResponse.corrected_text,
          corrections_data: parsedResponse.corrections,
        },
      ]);

      // Reload history
      loadHistory();
    } catch (error) {
      console.error('Error checking grammar:', error);
      setCorrectedText('Error: Unable to check grammar. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const acceptCorrection = (correction: Correction) => {
    const newText = inputText.replace(correction.original_word, correction.suggested_word);
    setInputText(newText);
    setCorrections(corrections.filter(c => c !== correction));
  };

  const highlightText = (text: string) => {
    if (corrections.length === 0) return text;
    
    let highlightedText = text;
    corrections.forEach((correction, index) => {
      const regex = new RegExp(`\\b${correction.original_word}\\b`, 'gi');
      highlightedText = highlightedText.replace(
        regex,
        `<span class="bg-red-500/30 border-b-2 border-red-500 cursor-pointer hover:bg-red-500/50 transition-all" data-correction-index="${index}">${correction.original_word}</span>`
      );
    });
    return highlightedText;
  };

  const getTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'grammar':
        return 'text-red-400 bg-red-500/20 border-red-500';
      case 'spelling':
        return 'text-yellow-400 bg-yellow-500/20 border-yellow-500';
      case 'punctuation':
        return 'text-blue-400 bg-blue-500/20 border-blue-500';
      case 'style':
        return 'text-green-400 bg-green-500/20 border-green-500';
      default:
        return 'text-purple-400 bg-purple-500/20 border-purple-500';
    }
  };

  const toggleHistory = () => {
    setShowHistory(!showHistory);
  };

  const wordCount = inputText.trim() ? inputText.trim().split(/\s+/).length : 0;
  const charCount = inputText.length;
  const handleClear = () => {
    setInputText('');
    setCorrections([]);
    setCorrectedText('');
  };
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inputText);
      alert('Input copied');
    } catch {}
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-purple-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
        <div className="absolute top-40 right-10 w-72 h-72 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
        <div className="absolute bottom-20 left-1/2 w-72 h-72 bg-pink-500 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>
      </div>

      <div className="relative z-10">
        {/* Header */}
        <header ref={heroRef} className="container mx-auto px-6 py-8">
          <div className="text-center">
            <h1 className="text-5xl font-bold mb-3 bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400">
              GrammarAI
            </h1>
          </div>
        </header>

        {/* Main Editor */}
        <main className="container mx-auto px-6 pb-20 flex items-center justify-center min-h-[calc(100vh-220px)]">
          <div ref={editorRef} className="w-full max-w-7xl mx-auto">
            <div className="text-center mb-6 text-gray-300 ">
              <p className="text-lg text-gray-300 max-w-2xl mx-auto">
                Elevate your writing with AI-powered grammar checking. Perfect grammar, every time.
              </p>
            </div>
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Input Section */}
              <div className="lg:col-span-2 bg-white/10 backdrop-blur-lg rounded-3xl p-6 shadow-2xl border border-white/20 hover:border-purple-400/50 transition-all duration-300">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <span className="text-purple-400">✍️</span> Your Text
                  </h2>
                  <div className="flex items-center gap-3 text-xs text-gray-300">
                    <div className="hidden sm:flex items-center gap-2 bg-slate-800/50 border border-white/10 rounded-lg px-2 py-1">
                      <span className="opacity-70">Language</span>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="bg-transparent focus:outline-none text-white"
                      >
                        <option className="bg-slate-900" value="English">English</option>
                        <option className="bg-slate-900" value="Indonesian">Indonesian</option>
                        <option className="bg-slate-900" value="Spanish">Spanish</option>
                        <option className="bg-slate-900" value="French">French</option>
                      </select>
                    </div>
                    <span className="opacity-70">{wordCount} words</span>
                    <span className="opacity-70">{charCount} chars</span>
                    {corrections.length > 0 && (
                      <span className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500">
                        {corrections.length} {corrections.length === 1 ? 'Issue' : 'Issues'}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="relative">
                  <textarea
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Type or paste your text here..."
                    className="w-full h-96 bg-slate-800/50 rounded-xl p-4 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300 resize-none"
                  />
                  {corrections.length > 0 && (
                    <div 
                      className="absolute inset-0 p-4 pointer-events-none text-white whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: highlightText(inputText) }}
                    />
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={handleCopy}
                    className="bg-white/10 hover:bg-white/20 border border-white/10 text-white text-sm font-medium py-2 px-4 rounded-lg transition-all"
                  >
                    Copy
                  </button>
                  <button
                    onClick={() => navigator.clipboard.readText().then(t => setInputText(prev => (prev ? prev + (prev.endsWith('\n') ? '' : '\n') + t : t)))}
                    className="bg-white/10 hover:bg-white/20 border border-white/10 text-white text-sm font-medium py-2 px-4 rounded-lg transition-all"
                  >
                    Paste
                  </button>
                  <button
                    onClick={handleClear}
                    className="bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-sm font-medium py-2 px-4 rounded-lg transition-all"
                  >
                    Clear
                  </button>
                </div>

                <button
                  onClick={checkGrammar}
                  disabled={isLoading || !inputText.trim()}
                  className="mt-4 w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg transform hover:scale-105 transition-all duration-300 disabled:scale-100 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Checking Grammar...
                    </span>
                  ) : (
                    'Check Grammar'
                  )}
                </button>
              </div>

              {/* Suggestions Panel */}
              <div
                ref={suggestionsRef}
                className="bg-white/10 backdrop-blur-lg rounded-3xl p-6 shadow-2xl border border-white/20 hover:border-blue-400/50 transition-all duration-300"
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <span className="text-blue-400">💡</span> Assistant
                  </h2>
                  <div className="bg-slate-800/50 border border-white/10 rounded-lg p-1 flex text-sm">
                    <button
                      onClick={() => setActiveTab('correct')}
                      className={`px-3 py-1 rounded-md ${activeTab === 'correct' ? 'bg-blue-500/20 text-blue-300' : 'text-gray-300 hover:text-white'}`}
                    >
                      Correct
                    </button>
                    <button
                      onClick={() => setActiveTab('paraphrase')}
                      className={`px-3 py-1 rounded-md ${activeTab === 'paraphrase' ? 'bg-purple-500/20 text-purple-300' : 'text-gray-300 hover:text-white'}`}
                    >
                      Paraphrase
                    </button>
                  </div>
                </div>

                {activeTab === 'correct' && (corrections.length > 0 ? (
                  <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
                    {corrections.map((correction, index) => (
                      <div
                        key={index}
                        className="bg-slate-800/50 rounded-xl p-4 border border-white/10 hover:border-white/30 transition-all duration-300"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <span className={`text-xs px-2 py-1 rounded-full border ${getTypeColor(correction.type)}`}>
                            {correction.type}
                          </span>
                        </div>
                        
                        <div className="mb-3">
                          <p className="text-sm text-gray-400 mb-1">Original:</p>
                          <p className="text-red-400 line-through">{correction.original_word}</p>
                        </div>

                        <div className="mb-3">
                          <p className="text-sm text-gray-400 mb-1">Suggestion:</p>
                          <p className="text-green-400 font-semibold">{correction.suggested_word}</p>
                        </div>

                        <p className="text-sm text-gray-300 mb-3">{correction.explanation}</p>

                        <div className="flex gap-2">
                          <button
                            onClick={() => acceptCorrection(correction)}
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-all duration-300"
                          >
                            Accept
                          </button>
                          <button
                            onClick={() => setCorrections(corrections.filter(c => c !== correction))}
                            className="flex-1 bg-gray-600 hover:bg-gray-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-all duration-300"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-gray-400 italic">
                      {correctedText ? 'No issues found! Your text looks great.' : 'Suggestions will appear here after checking your text.'}
                    </p>
                  </div>
                ))}

                {activeTab === 'paraphrase' && (
                  <div className="text-center py-12">
                    <p className="text-gray-300 mb-3">Paraphrase is coming soon.</p>
                    <p className="text-gray-400 text-sm">We will rephrase your text in your selected language: <span className="text-white font-medium">{language}</span>.</p>
                  </div>
                )}

                {correctedText && (
                  <div className="mt-6 pt-6 border-t border-white/10">
                    <h3 className="text-sm font-semibold mb-2 text-gray-300">Corrected Version:</h3>
                    <div className="bg-slate-800/50 rounded-lg p-3 mb-3 max-h-32 overflow-y-auto">
                      <p className="text-sm text-white">{correctedText}</p>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(correctedText);
                        alert('Copied to clipboard!');
                      }}
                      className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-all duration-300"
                    >
                      Copy Corrected Text
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* History Button */}
            <div className="mt-6 text-center">
              <button
                onClick={toggleHistory}
                className="bg-white/10 backdrop-blur-lg hover:bg-white/20 text-white font-semibold py-2 px-6 rounded-full shadow-lg border border-white/20 transition-all duration-300"
              >
                {showHistory ? 'Hide History' : 'Show History'}
              </button>
            </div>

            {/* History Panel */}
            {showHistory && (
              <div className="mt-6 bg-white/10 backdrop-blur-lg rounded-3xl p-6 shadow-2xl border border-white/20">
                <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                  <span className="text-yellow-400">📜</span> Recent History
                </h2>
                {history.length > 0 ? (
                  <div className="grid md:grid-cols-2 gap-4 max-h-96 overflow-y-auto">
                    {history.map((item) => (
                      <div
                        key={item.id}
                        className="bg-slate-800/50 rounded-xl p-4 hover:bg-slate-800/70 transition-all duration-300 cursor-pointer"
                        onClick={() => {
                          setInputText(item.input_text);
                          setCorrectedText(item.corrected_text);
                          setShowHistory(false);
                        }}
                      >
                        <p className="text-xs text-gray-400 mb-2">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                        <p className="text-sm text-white line-clamp-2">{item.input_text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 italic text-center py-8">No history yet. Start checking your grammar!</p>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      <style jsx>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}

