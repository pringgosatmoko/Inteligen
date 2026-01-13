
import React, { useState, useContext } from 'react';
import { aiService } from '../services/gemini';
import { Message } from '../types';
import { ConfigContext } from '../App';

const SearchLab: React.FC = () => {
  const { config } = useContext(ConfigContext);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{text: string; sources: any[]} | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async () => {
    if (!query.trim() || isLoading) return;
    setIsLoading(true);
    try {
      // Correct service call with config
      const data = await aiService.searchGrounding(query, config);
      setResults(data);
    } catch (error) {
      console.error(error);
      alert("Gagal melakukan pencarian.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-xl font-bold mb-2 flex items-center gap-2">
          <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Google Search Grounding
        </h3>
        <p className="text-slate-400 text-sm mb-6">Hubungkan Gemini ke informasi dunia nyata yang paling baru.</p>

        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Cari berita terbaru, skor olahraga, atau tren..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors"
          />
          <button
            onClick={handleSearch}
            disabled={isLoading}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white px-6 py-2 rounded-xl transition-all font-semibold"
          >
            {isLoading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {results && (
        <div className="animate-in fade-in zoom-in duration-300 space-y-4">
          <div className="bg-slate-800/50 p-6 rounded-2xl border border-slate-700">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">AI Response</h4>
            <div className="prose prose-invert max-w-none text-slate-200 text-sm leading-relaxed">
              {results.text}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest px-2">Grounding Sources</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {results.sources.map((source, i) => (
                <a
                  key={i}
                  href={source.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 bg-slate-900 border border-slate-800 rounded-xl hover:border-blue-500/50 transition-all group"
                >
                  <div className="w-8 h-8 rounded bg-blue-500/10 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
                    </svg>
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <p className="text-xs font-medium text-slate-200 truncate group-hover:text-blue-400 transition-colors">
                      {source.title}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">{source.uri}</p>
                  </div>
                  <svg className="w-3 h-3 text-slate-600 group-hover:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchLab;
