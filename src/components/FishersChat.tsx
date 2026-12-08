import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { subscribeMessages, sendMessage, type LiveMessage } from '@/lib/firebaseChat';
import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';

interface Props {
  city: CityId;
}

export default function FishersChat({ city }: Props) {
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [connected, setConnected] = useState(false);
  const [nickname, setNickname] = useState(() => localStorage.getItem('sayyad-nick') ?? '');
  const [savedNick, setSavedNick] = useState(() => !!localStorage.getItem('sayyad-nick'));
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const activeCity = CITIES.find((c) => c.id === city)!;

  useEffect(() => {
    let cancelled = false;
    const unsub = subscribeMessages(
      (m) => {
        if (cancelled) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m].slice(-50)));
      },
      (ok) => {
        if (!cancelled) setConnected(ok);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSaveNick = () => {
    const n = nickname.trim().slice(0, 20);
    if (!n) return;
    localStorage.setItem('sayyad-nick', n);
    setSavedNick(true);
  };

  const handleSend = async () => {
    const body = text.trim();
    if (!body || !savedNick) return;
    setText('');
    const ok = await sendMessage(nickname.trim(), body);
    if (!ok) {
      // keep the user's message text so they can retry when back online
      setText(body);
      setConnected(false);
    }
  };

  return (
    <section className="shrink-0 bg-[#152d36] border-t border-[#1d3a45] px-3 py-2.5">
      <div className="flex items-center gap-2 mb-2">
        <MessageCircle size={15} className="text-[#00e676]" />
        <h2 className="text-sm font-bold flex-1">غرفة دردشة الصيادين — sayyad-chat</h2>
        <span
          className={`text-[11px] font-bold ${connected ? 'text-[#00e676]' : 'text-red-400'}`}
        >
          {connected ? 'متصلة' : 'غير متصلة - تحقق من النت'}
        </span>
      </div>

      <div
        className="h-[180px] overflow-y-auto bg-[#0d2229] border border-[#1d3a45] rounded-xl px-3 py-2 space-y-1.5 mb-2"
        aria-live="polite"
      >
        {messages.length === 0 && (
          <p className="text-center text-[11px] text-[#5f8a92] mt-12">
            لا رسائل بعد — شارك أحوال الصيد مع بقية الصيادين
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className="text-xs leading-relaxed">
            <span className="text-[#f2b613] font-bold">{m.nickname}</span>
            <span className="text-[#5f8a92] text-[10px] mx-1.5" dir="ltr">
              {new Date(m.at).toLocaleTimeString('ar-SD', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="text-white">{m.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-2">
        {!savedNick ? (
          <>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveNick()}
              placeholder="اسمك"
              maxLength={20}
              className="w-28 bg-[#0d2229] border border-[#1d3a45] rounded-full px-3 py-2 text-xs outline-none focus:border-[#00e676] transition-colors placeholder:text-[#5f8a92]"
            />
            <button
              onClick={handleSaveNick}
              className="shrink-0 bg-[#1d3a45] hover:bg-[#24485a] text-xs font-bold rounded-full px-4 py-2 transition-colors"
            >
              حفظ الاسم
            </button>
          </>
        ) : (
          <span className="text-[11px] text-[#9fc3c9] shrink-0 truncate max-w-[110px]">
            {nickname}
          </span>
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="اكتب رسالتك..."
          maxLength={300}
          className="flex-1 min-w-0 bg-[#0d2229] border border-[#1d3a45] rounded-full px-3 py-2 text-xs outline-none focus:border-[#00e676] transition-colors placeholder:text-[#5f8a92]"
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || !savedNick}
          className="shrink-0 bg-[#00e676] disabled:opacity-40 text-[#08202a] text-xs font-black rounded-full px-4 py-2 transition-opacity"
        >
          إرسال
        </button>
      </div>
    </section>
  );
}
