import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, LogIn, MessageSquare, Send } from 'lucide-react';
import { formatSerial } from '../game/catalog';
import type { LobbyChatMessage } from '../game/types';

interface LobbyChatBoxProps {
  messages: LobbyChatMessage[];
  currentUserId: string;
  isGuest: boolean;
  onSendMessage: (text: string) => Promise<void> | void;
  onGoogleSignIn: () => void;
  onInputFocusChange: (focused: boolean) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideToggleButton?: boolean;
}

export const LobbyChatBox: React.FC<LobbyChatBoxProps> = ({
  messages,
  currentUserId,
  isGuest,
  onSendMessage,
  onGoogleSignIn,
  onInputFocusChange,
  open: controlledOpen,
  onOpenChange,
  hideToggleButton = false,
}) => {
  const [internalOpen, setInternalOpen] = useState(true);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const lastSeenCountRef = useRef(messages.length);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setUnread(0);
      lastSeenCountRef.current = messages.length;
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    } else if (messages.length > lastSeenCountRef.current) {
      setUnread((prev) => prev + (messages.length - lastSeenCountRef.current));
      lastSeenCountRef.current = messages.length;
    }
  }, [messages, open]);

  useEffect(() => {
    return () => {
      onInputFocusChange(false);
    };
  }, [onInputFocusChange]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest || sending) return;
    const text = draft.trim();
    if (!text) return;
    setSending(true);
    setDraft('');
    try {
      await onSendMessage(text);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  if (!open) {
    if (hideToggleButton) return null;
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto clip-bs-sm bg-[#0b101b]/95 border border-slate-600/80 hover:border-amber-400 px-3 py-1.5 flex items-center gap-2 text-xs font-display font-bold uppercase text-white shadow-xl cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
        <span>Server Chat</span>
        {unread > 0 && (
          <span className="font-mono-num text-[10px] bg-emerald-500 text-stone-950 font-extrabold px-1.5 py-0.2">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
      </button>
    );
  }

  return (
    <div className="pointer-events-auto w-[270px] sm:w-[300px] clip-bs-sm bg-[#0a0f19]/92 border border-slate-600/80 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <button
        type="button"
        onClick={() => {
          onInputFocusChange(false);
          setOpen(false);
        }}
        className="flex items-center justify-between px-2.5 py-1.5 bg-[#0f1624] border-b border-slate-700/80 text-left cursor-pointer hover:bg-[#162033]"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-100">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-live-dot" />
          <MessageSquare className="w-3.5 h-3.5 text-amber-300" />
          <span>Server Chat</span>
          <span className="text-[10px] font-mono-num text-slate-400">({messages.length})</span>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {/* Message List */}
      <div
        ref={scrollRef}
        className="h-[116px] sm:h-[132px] overflow-y-auto custom-scroll px-2.5 py-1.5 space-y-1 text-[11px] leading-snug"
      >
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-slate-500 text-[10px] px-2">
            No messages yet. Walk around the plaza and say hello to other players!
          </div>
        ) : (
          messages.map((m) => {
            const isSelf = m.senderId === currentUserId;
            const hasExclusive = m.exclusiveSerial > 0;
            return (
              <div key={m.id} className="break-words text-left">
                <span className="font-mono-num text-[9px] text-slate-400 mr-1">
                  [{m.level}]
                </span>
                <span
                  className={`font-bold mr-1 ${
                    hasExclusive
                      ? 'text-amber-300'
                      : isSelf
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {m.senderName}
                  {hasExclusive ? ` ${formatSerial(m.exclusiveSerial)}` : ''}:
                </span>
                <span className="text-slate-100">{m.text}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Input / Guest Sign-In Gate */}
      {isGuest ? (
        <div className="border-t border-slate-700/80 bg-[#0d1421] px-2 py-1.5 flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400 truncate">
            Sign in to chat &amp; trade live
          </span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="clip-bs-sm inline-flex items-center gap-1 bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/70 px-2 py-1 text-[10px] font-bold text-sky-200 cursor-pointer shrink-0"
          >
            <LogIn className="w-3 h-3" />
            Google
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-700/80 bg-[#0d1421] flex items-center gap-1 p-1"
        >
          <input
            ref={inputRef}
            type="text"
            value={draft}
            maxLength={160}
            onFocus={() => onInputFocusChange(true)}
            onBlur={() => onInputFocusChange(false)}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
            }}
            placeholder="Say something to the lobby..."
            className="flex-1 min-w-0 bg-[#060a12] border border-slate-700/80 focus:border-amber-400 px-2 py-1 text-[11px] text-white placeholder-slate-500 outline-none"
          />
          <button
            type="submit"
            disabled={sending || draft.trim().length === 0}
            aria-label="Send message"
            className="w-7 h-7 bg-amber-400 hover:bg-amber-300 text-stone-950 flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </div>
  );
};
