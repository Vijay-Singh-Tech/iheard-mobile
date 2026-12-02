import { useRef, useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from '../services/supabase';

type Exchange = { prompt: string; reply: string; urgent: boolean };
export type CompanionReply = { kind: 'support' | 'urgent'; reply: string };
export const companionMessageLimit = 1500;

export function useCompanionConversation() {
  const [draft, setDraft] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [savedText, setSavedText] = useState('');
  const inFlight = useRef(false);

  async function send() {
    const prompt = draft.trim();
    if (!prompt || inFlight.current) return;
    if (prompt.length > companionMessageLimit) {
      setError('Shorten your message to 1,500 characters before sending.');
      return;
    }
    inFlight.current = true;
    setSending(true);
    setError('');
    const messages = exchanges.slice(-6).flatMap(({ prompt, reply }) => [
      { role: 'user', text: prompt },
      { role: 'assistant', text: reply },
    ]);
    messages.push({ role: 'user', text: prompt });
    try {
      const { data, error: requestError } = await supabase.functions.invoke<CompanionReply>('companion-chat', { body: { messages }, timeout: 30_000 });
      if (requestError) throw requestError;
      if (!data || (data.kind !== 'support' && data.kind !== 'urgent') || typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('Invalid response');
      }
      setExchanges((previous) => [...previous, { prompt, reply: data.reply, urgent: data.kind === 'urgent' }]);
      setDraft('');
    } catch (failure) {
      const status = failure instanceof FunctionsHttpError ? failure.context.status : undefined;
      setError(status === 401 || status === 403 ? 'Sign in again to send this draft. It is still here.'
        : status === 404 ? 'The companion service is unavailable. Your draft is still here.'
        : status === 429 ? 'Too many requests. Wait a moment and try again. Your draft is still here.'
          : 'iHEARD couldn’t reply. Your draft is still here. Try sending again.');
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  function reset() {
    setDraft('');
    setExchanges([]);
    setError('');
    setSavedText('');
  }

  return { draft, setDraft, exchanges, sending, error, send, reset, savedText, setSavedText };
}

export type CompanionConversation = ReturnType<typeof useCompanionConversation>;
