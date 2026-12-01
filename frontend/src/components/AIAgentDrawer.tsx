import React, { useState, useEffect } from 'react';
import { Bot, X, Send, Sparkles, AlertTriangle, CheckCircle2, UserCheck, Calendar, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface AIAgentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  data?: any;
  timestamp: string;
}

export const AIAgentDrawer: React.FC<AIAgentDrawerProps> = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';

  const defaultWelcome = isStudent
    ? `Hello ${user?.name || 'Student'}! I am your AI Attendance Assistant. You can ask me about your personal attendance, subject breakdown, or specific dates you were marked absent.`
    : `Hello ${user?.name || 'Faculty'}! I am your Autonomous Attendance Assistant. Ask me anything about student records, low attendance defaulters (<75%), today's classes, or semester statistics.`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'agent',
      text: defaultWelcome,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setMessages([
        {
          id: '1',
          sender: 'agent',
          text: defaultWelcome,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [user?.id, user?.role]);

  if (!isOpen) return null;

  const quickPrompts = isStudent
    ? [
        "What is my attendance percentage?",
        "How many classes do I need to attend to reach 85%?",
        "When was I absent?",
        "Show my subject-wise attendance",
      ]
    : [
        "Who has attendance below 75%?",
        "How many students attended today?",
        "Show attendance of 14",
        "How many classes conducted this semester?",
      ];

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setLoading(true);

    try {
      const res = await api.sendAgentMessage(query);
      const agentMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'agent',
        text: res.answer,
        data: res.data,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, agentMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'agent',
          text: `Sorry, I encountered an issue: ${err.message || 'Unable to process request'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end">
      <div className="w-full sm:max-w-md bg-[#0c101d] border-l border-white/[0.1] shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-4 border-b border-white/[0.08] flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-semibold text-white text-sm">Attendance Assistant</h3>
                {isStudent && (
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 font-medium flex items-center">
                    <ShieldCheck className="w-3 h-3 inline mr-1" />
                    <span>Private Account</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {isStudent ? 'Personal Attendance Analytics & Absences' : 'Natural Language Analytics & Course Controls'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message Log */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3.5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'btn-primary text-white rounded-br-none shadow-sm'
                    : 'bg-white/[0.04] border border-white/[0.08] text-slate-200 rounded-bl-none'
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>
              </div>
              <span className="text-[10px] text-slate-500 mt-1 px-1">{msg.timestamp}</span>
            </div>
          ))}

          {loading && (
            <div className="flex items-center space-x-2 bg-white/[0.04] p-2.5 rounded-xl w-fit border border-white/[0.08] text-indigo-300 text-xs">
              <Sparkles className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              <span>Analyzing records...</span>
            </div>
          )}
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2.5 border-t border-white/[0.06] bg-white/[0.01]">
          <p className="text-[11px] font-medium text-slate-400 mb-1.5">Suggested Queries:</p>
          <div className="flex flex-wrap gap-1.5">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(qp)}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-indigo-500/20 hover:text-indigo-200 border border-white/[0.08] text-slate-300 transition"
              >
                {qp}
              </button>
            ))}
          </div>
        </div>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 border-t border-white/[0.08] bg-[#090d16]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center space-x-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask attendance question..."
              className="flex-1 bg-slate-900/90 border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 transition"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 sm:p-2.5 rounded-xl btn-primary text-white disabled:opacity-50 transition shadow-sm font-medium"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
