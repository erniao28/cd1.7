
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Quote, ExpiryConfig, TenorType, ParsedQuote } from './types';
import { ALL_BANKS } from './constants';
import { getNextWorkday, fuzzyMatchBank, normalizeTenor, formatDate, getDayOfWeek } from './utils';
import { parseQuotesWithGemini } from './geminiService';
import { 
  Clipboard, 
  Trash2, 
  Plus, 
  Settings, 
  Search, 
  ArrowUpRight, 
  Image as ImageIcon,
  Edit2,
  Check,
  X,
  Copy
} from 'lucide-react';

export default function App() {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [expiryConfigs, setExpiryConfigs] = useState<ExpiryConfig[]>([
    { tenor: '1M', date: '2025/10/16', weekday: '周四' },
    { tenor: '3M', date: '2025/12/16', weekday: '周二' },
    { tenor: '6M', date: '2026/03/16', weekday: '周一' },
    { tenor: '9M', date: '2026/06/16', weekday: '周二' },
    { tenor: '1Y', date: '2026/09/16', weekday: '周三' },
  ]);
  const [inputText, setInputText] = useState('');
  const [expiryInput, setExpiryInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTenor, setFilterTenor] = useState<TenorType | 'ALL'>('ALL');
  const [filterRating, setFilterRating] = useState<'AAA' | 'AA+' | 'ALL'>('ALL');
  const [sortByYield, setSortByYield] = useState<'NONE' | 'ASC' | 'DESC'>('NONE');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Auto-fill expiry dates if user pastes standard header block
  const handleExpiryUpdate = () => {
    const lines = expiryInput.split('\n');
    const newConfigs = [...expiryConfigs];
    lines.forEach(line => {
      // (1M 到期日 2025/10/16 周四)
      const match = line.match(/\((1M|3M|6M|9M|1Y)\s+到期日\s+([\d/]+)\s+(周[一二三四五六日])\)/);
      if (match) {
        const [_, tenor, date, weekday] = match;
        const index = newConfigs.findIndex(c => c.tenor === tenor);
        if (index !== -1) {
          newConfigs[index] = { tenor: tenor as TenorType, date, weekday };
        }
      }
    });
    setExpiryConfigs(newConfigs);
    setExpiryInput('');
  };

  const processQuotes = async () => {
    if (!inputText.trim()) return;
    setIsLoading(true);
    try {
      const parsedResults = await parseQuotesWithGemini(inputText);
      
      setQuotes(prev => {
        let newQuotes = [...prev];
        parsedResults.forEach(p => {
          const bankMatch = fuzzyMatchBank(p.bankName);
          const tenorMatch = normalizeTenor(p.tenor);
          
          if (bankMatch && tenorMatch) {
            const existingIndex = newQuotes.findIndex(q => q.bankName === bankMatch.name && q.tenor === tenorMatch);
            const isIncreased = existingIndex !== -1 && p.yield > newQuotes[existingIndex].yield;
            
            const newQuote: Quote = {
              id: existingIndex !== -1 ? newQuotes[existingIndex].id : Math.random().toString(36).substr(2, 9),
              bankName: bankMatch.name,
              rating: bankMatch.rating,
              nextWorkday: getNextWorkday(),
              tenor: tenorMatch,
              yield: p.yield,
              amount: p.amount || '',
              isIncreased,
              updatedAt: Date.now()
            };

            if (existingIndex !== -1) {
              newQuotes[existingIndex] = newQuote;
            } else {
              newQuotes.push(newQuote);
            }
          }
        });
        return newQuotes;
      });
      setInputText('');
    } finally {
      setIsLoading(false);
    }
  };

  const filteredQuotes = useMemo(() => {
    let result = [...quotes];

    if (searchTerm) {
      result = result.filter(q => q.bankName.includes(searchTerm));
    }
    if (filterTenor !== 'ALL') {
      result = result.filter(q => q.tenor === filterTenor);
    }
    if (filterRating !== 'ALL') {
      result = result.filter(q => q.rating === filterRating);
    }

    // Default Sorting: AAA then AA+, then Tenor 1M->1Y, then yield desc
    result.sort((a, b) => {
      if (a.rating !== b.rating) return a.rating === 'AAA' ? -1 : 1;
      const tenorOrder = { '1M': 1, '3M': 2, '6M': 3, '9M': 4, '1Y': 5 };
      if (a.tenor !== b.tenor) return tenorOrder[a.tenor] - tenorOrder[b.tenor];
      return b.yield - a.yield;
    });

    if (sortByYield !== 'NONE') {
      result.sort((a, b) => sortByYield === 'ASC' ? a.yield - b.yield : b.yield - a.yield);
    }

    return result;
  }, [quotes, searchTerm, filterTenor, filterRating, sortByYield]);

  const copyFullText = () => {
    let output = "";
    const tenors: TenorType[] = ['1M', '3M', '6M', '9M', '1Y'];
    
    tenors.forEach((tenor, idx) => {
      const config = expiryConfigs.find(c => c.tenor === tenor);
      const tenorQuotes = filteredQuotes.filter(q => q.tenor === tenor);
      
      if (tenorQuotes.length > 0) {
        output += `(${tenor} 到期日 ${config?.date} ${config?.weekday})\n`;
        tenorQuotes.forEach(q => {
          output += `${q.bankName}\t${q.rating}\t${q.nextWorkday}\t${q.tenor}\t${q.yield}%\t${q.isIncreased ? '↑' : ''} ${q.amount}\n`;
        });
        if (idx < tenors.length - 1) output += "----------------------------------------\n";
      }
    });

    navigator.clipboard.writeText(output.trim());
    alert('已复制到剪贴板');
  };

  const deleteQuote = (id: string) => {
    setQuotes(prev => prev.filter(q => q.id !== id));
  };

  const handleEditChange = (id: string, field: keyof Quote, value: any) => {
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, [field]: value } : q));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">存单报价管理系统</h1>
          <p className="text-slate-500 mt-1">智能解析 · 标准输出 · 实时更新</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={copyFullText}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition shadow-sm font-medium"
          >
            <Clipboard size={18} />
            复制全文报价
          </button>
        </div>
      </header>

      {/* Expiry Config Section */}
      <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-800">
          <Settings size={20} className="text-indigo-500" />
          到期日配置 (支持模糊输入)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <textarea 
              className="w-full h-32 border border-slate-200 rounded-lg p-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition"
              placeholder="输入今日到期日更新，格式如：(1M 到期日 2025/10/16 周四)..."
              value={expiryInput}
              onChange={(e) => setExpiryInput(e.target.value)}
            />
            <button 
              onClick={handleExpiryUpdate}
              className="w-full bg-slate-800 hover:bg-slate-900 text-white py-2 rounded-lg text-sm font-medium transition"
            >
              更新到期日设置
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {expiryConfigs.map(config => (
              <div key={config.tenor} className="bg-slate-50 p-3 rounded-lg border border-slate-100 relative group">
                <div className="text-xs font-bold text-indigo-600 mb-1">{config.tenor}</div>
                <div className="text-sm font-medium text-slate-700">{config.date}</div>
                <div className="text-xs text-slate-400">{config.weekday}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Input Section */}
      <section className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2 text-slate-800">
          <Plus size={20} className="text-emerald-500" />
          录入非标准报价
        </h2>
        <div className="space-y-4">
          <textarea 
            className="w-full h-40 border border-slate-200 rounded-lg p-4 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition font-mono"
            placeholder="粘贴各种非标准化报价，系统将自动识别解析...&#10;示例：兴业 3个月 1.54 40e+"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
          />
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-400 italic">由 Gemini AI 驱动，支持模糊解析</p>
            <button 
              onClick={processQuotes}
              disabled={isLoading || !inputText.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white px-8 py-2.5 rounded-lg font-semibold transition shadow-sm flex items-center gap-2"
            >
              {isLoading ? '解析中...' : '解析并添加到列表'}
            </button>
          </div>
        </div>
      </section>

      {/* Quote List & Filters */}
      <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-slate-800">当前实时报价单</h2>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="搜索银行..."
                  className="pl-10 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none w-full md:w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <select 
                className="border border-slate-200 rounded-lg text-sm px-3 py-1.5 bg-white outline-none"
                value={filterTenor}
                onChange={(e) => setFilterTenor(e.target.value as any)}
              >
                <option value="ALL">全部期限</option>
                <option value="1M">1M</option>
                <option value="3M">3M</option>
                <option value="6M">6M</option>
                <option value="9M">9M</option>
                <option value="1Y">1Y</option>
              </select>
              <select 
                className="border border-slate-200 rounded-lg text-sm px-3 py-1.5 bg-white outline-none"
                value={filterRating}
                onChange={(e) => setFilterRating(e.target.value as any)}
              >
                <option value="ALL">全部评级</option>
                <option value="AAA">AAA</option>
                <option value="AA+">AA+</option>
              </select>
              <button 
                className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition flex items-center gap-1 ${sortByYield !== 'NONE' ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white border-slate-200 text-slate-600'}`}
                onClick={() => setSortByYield(prev => prev === 'NONE' ? 'DESC' : prev === 'DESC' ? 'ASC' : 'NONE')}
              >
                收益率 {sortByYield === 'DESC' ? '↓' : sortByYield === 'ASC' ? '↑' : ''}
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">银行名称</th>
                <th className="px-6 py-4">评级</th>
                <th className="px-6 py-4">发稿日</th>
                <th className="px-6 py-4">期限</th>
                <th className="px-6 py-4">收益率</th>
                <th className="px-6 py-4">募集量/备注</th>
                <th className="px-6 py-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredQuotes.length > 0 ? filteredQuotes.map(quote => (
                <tr key={quote.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4 font-semibold text-slate-800">
                    {editingId === quote.id ? (
                      <input 
                        type="text" 
                        className="border px-2 py-1 rounded w-32 outline-none focus:ring-1 focus:ring-indigo-500" 
                        value={quote.bankName} 
                        onChange={(e) => handleEditChange(quote.id, 'bankName', e.target.value)}
                      />
                    ) : quote.bankName}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${quote.rating === 'AAA' ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'}`}>
                      {quote.rating}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {editingId === quote.id ? (
                      <input 
                        type="text" 
                        className="border px-2 py-1 rounded w-16 outline-none focus:ring-1 focus:ring-indigo-500" 
                        value={quote.nextWorkday} 
                        onChange={(e) => handleEditChange(quote.id, 'nextWorkday', e.target.value)}
                      />
                    ) : quote.nextWorkday}
                  </td>
                  <td className="px-6 py-4 font-medium text-slate-600">{quote.tenor}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1 font-bold text-slate-900">
                      {editingId === quote.id ? (
                        <input 
                          type="number" 
                          step="0.01"
                          className="border px-2 py-1 rounded w-20 outline-none focus:ring-1 focus:ring-indigo-500" 
                          value={quote.yield} 
                          onChange={(e) => handleEditChange(quote.id, 'yield', parseFloat(e.target.value))}
                        />
                      ) : (
                        <>
                          {quote.yield}%
                          {quote.isIncreased && <ArrowUpRight size={14} className="text-red-500 animate-pulse" />}
                        </>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500 italic">
                    {editingId === quote.id ? (
                      <input 
                        type="text" 
                        className="border px-2 py-1 rounded w-full outline-none focus:ring-1 focus:ring-indigo-500" 
                        value={quote.amount} 
                        onChange={(e) => handleEditChange(quote.id, 'amount', e.target.value)}
                      />
                    ) : quote.amount}
                  </td>
                  <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                    {editingId === quote.id ? (
                      <button onClick={() => setEditingId(null)} className="text-green-600 p-1 hover:bg-green-50 rounded"><Check size={18}/></button>
                    ) : (
                      <button onClick={() => setEditingId(quote.id)} className="text-slate-400 hover:text-indigo-600 p-1 hover:bg-indigo-50 rounded transition"><Edit2 size={18} /></button>
                    )}
                    <button 
                      onClick={() => {
                        const lineText = `${quote.bankName}\t${quote.rating}\t${quote.nextWorkday}\t${quote.tenor}\t${quote.yield}%\t${quote.isIncreased ? '↑' : ''} ${quote.amount}`;
                        navigator.clipboard.writeText(lineText);
                        alert('单条报价已复制');
                      }}
                      className="text-slate-400 hover:text-emerald-600 p-1 hover:bg-emerald-50 rounded transition"
                    >
                      <Copy size={18} />
                    </button>
                    <button 
                      onClick={() => deleteQuote(quote.id)}
                      className="text-slate-400 hover:text-red-600 p-1 hover:bg-red-50 rounded transition"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    暂无报价数据，请在上方区域录入
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Visual Report Section */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ImageIcon size={24} className="text-pink-500" />
            可视化图表报价 (国利货币风格)
          </h2>
        </div>
        
        <div id="quotation-image" className="bg-white p-8 rounded-2xl shadow-xl border border-slate-200 max-w-4xl mx-auto overflow-hidden">
          <div className="flex justify-between items-end border-b-2 border-slate-900 pb-4 mb-6">
            <div>
              <div className="text-3xl font-black text-slate-900 tracking-tighter uppercase italic">Quotations. <span className="text-indigo-600 text-xl not-italic">DAILY CD</span></div>
              <div className="text-sm font-medium text-slate-500 uppercase tracking-widest mt-1">Institutional Grade Bank Certificate Of Deposit</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-slate-900">{formatDate(new Date())}</div>
              <div className="text-xs text-slate-400 font-mono">CONFIDENTIAL & REAL-TIME</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8">
            {['1M', '3M', '6M', '9M', '1Y'].map(tenor => {
              const tenorQuotes = filteredQuotes.filter(q => q.tenor === tenor);
              const config = expiryConfigs.find(c => c.tenor === tenor);
              if (tenorQuotes.length === 0) return null;

              return (
                <div key={tenor} className="space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="bg-slate-900 text-white px-3 py-1 rounded font-bold text-sm min-w-[60px] text-center">{tenor}</div>
                    <div className="text-sm font-semibold text-slate-400 flex-1">
                      到期日: {config?.date} ({config?.weekday})
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {tenorQuotes.map(q => (
                      <div key={q.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/30">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{q.bankName}</span>
                          <span className="text-[10px] text-slate-400 uppercase tracking-tighter">{q.rating} · {q.nextWorkday}</span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-lg font-black text-indigo-600 font-mono tracking-tighter">
                            {q.yield}%{q.isIncreased && <span className="text-red-500 ml-0.5">↑</span>}
                          </span>
                          <span className="text-[10px] text-slate-500 font-medium">{q.amount || '-'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-12 pt-6 border-t border-slate-100 flex justify-between items-center opacity-50">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">© Market Insight Data Terminal</div>
            <div className="flex gap-4">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                <span className="text-[10px] font-bold text-slate-500">AAA GRADE</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <span className="text-[10px] font-bold text-slate-500">AA+ GRADE</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      <footer className="text-center py-12 text-slate-400 text-sm">
        <p>© 2024 Bank Quotation Pro. Built with Gemini 3 for Enterprise Finance.</p>
      </footer>
    </div>
  );
}
