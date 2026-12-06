import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../auth/AuthProvider';
import { apiBaseUrl } from '../firebase';
import { demoDataMode, DEMO_UID, fetchProfile, fetchPlans } from '../lib/data';
import { useAsyncData } from '../lib/useAsyncData';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  preview?: boolean;
}

const SUGGESTIONS = [
  'What should I plant this season?',
  'Why are my paddy leaves turning yellow?',
  'How often should I water my plot?',
  'How do I prepare for heavy rain?',
];

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Used only in local preview when the backend is not reachable. Every answer is
// deliberately general, labelled as preview guidance and contains no chemical dosages.
function previewAnswer(question: string): string {
  const text = question.toLowerCase();
  const prefix = 'Preview guidance — the AI backend is not connected yet.\n\n';

  if (text.includes('yellow') || text.includes('leaf') || text.includes('leaves')) {
    return (
      prefix +
      'Yellowing can come from waterlogging, a nutrient shortage, root damage or disease. Check these first:\n' +
      '1. Is the soil soggy or dry below the surface?\n' +
      '2. Are older or newer leaves affected first?\n' +
      '3. Are there spots, insects or a bad smell at the roots?\n\n' +
      'Take a clear photo and submit it under Plant health so an officer can review it. Avoid spraying until the cause is confirmed.'
    );
  }
  if (text.includes('water') || text.includes('irrigat') || text.includes('dry')) {
    return (
      prefix +
      'Check the soil 2–3 cm below the surface before watering. Water in the early morning where possible, and keep the bed or field evenly moist rather than flooding it.\n\n' +
      'Paddy fields are different from beds: follow your local irrigation schedule and drain before heavy rain. If leaves wilt at midday but recover in the evening, the plant may still have enough water.'
    );
  }
  if (text.includes('rain') || text.includes('flood') || text.includes('storm')) {
    return (
      prefix +
      'Before heavy rain: clear drains, secure loose covers, and avoid applying fertiliser or sprays that will wash away. After the rain: check for waterlogging, broken stems and new leaf spots.\n\n' +
      'Photograph any damage and record it in Plant health. Contact your agriculture officer if a large area is affected or if water stays standing for more than a day.'
    );
  }
  if (text.includes('pest') || text.includes('insect') || text.includes('worm') || text.includes('spot')) {
    return (
      prefix +
      'Check the underside of leaves and the growing tips early in the morning. Remove badly affected leaves and keep them away from the plot. Note the pest size, colour and which crop it is on.\n\n' +
      'Do not mix or apply chemicals without confirming the pest and reading the product label. Submit a photo in Plant health and ask an officer before treating a whole plot.'
    );
  }
  if (text.includes('plant') || text.includes('season') || text.includes('crop') || text.includes('grow')) {
    return (
      prefix +
      'Choose a crop that matches your water supply, sunlight, plot size and market. For a first season, short-duration vegetables and well-adapted local varieties are easier to manage than a new crop on the whole plot.\n\n' +
      'Add your plot details in My plots and a crop plan on the dashboard so recommendations can use your real area, soil and district.'
    );
  }
  return (
    prefix +
    'I can help with crops, soil, water, pests, weather preparation and storage. Tell me the crop, the district and what you are seeing, or attach a photo in Plant health.\n\n' +
    'For anything urgent — spreading disease, severe wilting or a suspected poisoning — contact your local agriculture officer directly.'
  );
}

async function requestAnswer(
  message: string,
  history: ChatMessage[],
  context: Record<string, string>,
  token: string | null,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(`${apiBaseUrl}/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        message,
        lang: 'en',
        context,
        history: history
          .filter((item) => item.content.trim())
          .slice(-10)
          .map((item) => ({ role: item.role, content: item.content })),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `The assistant is unavailable (HTTP ${response.status}).`;
      try {
        const body = (await response.json()) as { detail?: string };
        if (body.detail) detail = body.detail;
      } catch {
        /* keep the status message */
      }
      throw new Error(detail);
    }

    const body = (await response.json()) as { reply?: string };
    if (!body.reply?.trim()) throw new Error('The assistant returned an empty answer.');
    return body.reply.trim();
  } finally {
    clearTimeout(timer);
  }
}

export default function Assistant() {
  const { user } = useAuth();
  const uid = user?.uid ?? (demoDataMode ? DEMO_UID : '');

  const profile = useAsyncData(() => fetchProfile(uid), [uid]);
  const plans = useAsyncData(() => fetchPlans(uid), [uid]);

  const context = useMemo<Record<string, string>>(() => {
    const activeCrops = (plans.data ?? [])
      .filter((plan) => plan.status === 'active')
      .map((plan) => plan.crop_id)
      .slice(0, 4)
      .join(', ');
    return {
      district: profile.data?.district ?? '',
      ds_division: profile.data?.ds_division ?? '',
      gn_division: profile.data?.gn_division ?? '',
      crops: activeCrops,
    };
  }, [profile.data, plans.data]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: newId(),
      role: 'assistant',
      content:
        `Hi, I'm the SEED assistant. Ask me about your crops, soil, water, pests or preparing for weather.\n\n` +
        'I give general guidance only. Confirm with your agriculture officer before spraying, spending money or making a big change.',
    },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || thinking) return;
    if (message.length > 2000) {
      setError('Please keep the question under 2000 characters.');
      return;
    }

    setError(null);
    setInput('');
    const userMessage: ChatMessage = { id: newId(), role: 'user', content: message };
    const history = [...messages, userMessage];
    setMessages(history);
    setThinking(true);

    try {
      const token = user ? await user.getIdToken() : null;
      const reply = await requestAnswer(message, history, context, token);
      setMessages((current) => [
        ...current,
        { id: newId(), role: 'assistant', content: reply },
      ]);
    } catch (requestError) {
      const reason =
        requestError instanceof Error ? requestError.message : 'The assistant is unavailable.';
      if (demoDataMode) {
        setMessages((current) => [
          ...current,
          { id: newId(), role: 'assistant', content: previewAnswer(message), preview: true },
        ]);
      } else {
        setMessages((current) => [
          ...current,
          {
            id: newId(),
            role: 'assistant',
            content:
              `${reason}\n\nCheck that the SEED backend is running and that GEMINI_API_KEY is set. ` +
              'You can still record the problem under Plant health for an officer to review.',
          },
        ]);
      }
    } finally {
      setThinking(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  return (
    <AppShell
      eyebrow="AI assistant"
      title="Ask SEED"
      subtitle="Practical answers for your plot, based on what you record here. Guidance only — confirm before you spend or spray."
      actions={
        <Link to="/plant-health" className="btn-secondary">
          Report a plant problem
        </Link>
      }
    >
      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 surface-card overflow-hidden flex flex-col min-h-[560px] max-h-[72dvh]">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-outline-subtle">
            <span className="w-10 h-10 rounded-full bg-leaf-dark text-on-leaf grid place-items-center shrink-0">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                eco
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-headline text-title-md text-ink truncate">SEED assistant</h2>
              <p className="text-label-md text-ink-muted">
                {thinking ? 'Thinking…' : 'English · general guidance'}
              </p>
            </div>
            <span className="badge badge-green">
              {demoDataMode ? 'Preview' : 'Online'}
            </span>
          </div>

          <div
            className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3"
            role="log"
            aria-live="polite"
            aria-label="Chat messages"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-body-md whitespace-pre-line ${
                    message.role === 'user'
                      ? 'bg-ink text-on-ink rounded-br-md'
                      : 'bg-surface-soft text-ink border border-outline-subtle rounded-bl-md'
                  }`}
                >
                  {message.preview && (
                    <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-amber-tint text-on-amber-tint px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        offline_bolt
                      </span>
                      Preview guidance
                    </span>
                  )}
                  {message.content}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-surface-soft border border-outline-subtle px-4 py-3 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-ink-muted animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-ink-muted animate-bounce"
                    style={{ animationDelay: '120ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-ink-muted animate-bounce"
                    style={{ animationDelay: '240ms' }}
                  />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-outline-subtle px-4 py-3">
            {error && (
              <p className="mb-2 rounded-xl bg-red-alert-tint text-on-red-alert-tint px-3 py-2 text-label-md">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={thinking}
                  onClick={() => void send(suggestion)}
                  className="px-2.5 py-1 rounded-full border border-outline-subtle bg-surface-soft text-ink-muted text-label-md hover:text-ink hover:border-leaf/40 transition-colors disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <label className="sr-only" htmlFor="assistant-input">
                Ask the SEED assistant
              </label>
              <input
                id="assistant-input"
                className="app-input flex-1"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about your crop, soil, water or pests…"
                maxLength={2000}
                autoComplete="off"
              />
              <button
                type="submit"
                className="btn-primary px-4"
                disabled={thinking || !input.trim()}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  send
                </span>
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
            <p className="mt-2 text-[11px] text-ink-muted">
              AI advice can be wrong. No chemical dosages are given here. For urgent crop loss or
              suspected poisoning, contact your local agriculture officer.
            </p>
          </div>
        </section>

        <aside className="flex flex-col gap-6">
          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-2">Get better answers</h2>
            <ul className="flex flex-col gap-2.5 text-body-md text-ink-muted">
              <li className="flex gap-2">
                <span className="material-symbols-outlined text-[18px] text-leaf shrink-0" aria-hidden="true">
                  location_on
                </span>
                <span>Include your district, crop and how old the plants are.</span>
              </li>
              <li className="flex gap-2">
                <span className="material-symbols-outlined text-[18px] text-leaf shrink-0" aria-hidden="true">
                  photo_camera
                </span>
                <span>For pests or spots, attach a clear photo under Plant health.</span>
              </li>
              <li className="flex gap-2">
                <span className="material-symbols-outlined text-[18px] text-leaf shrink-0" aria-hidden="true">
                  water_drop
                </span>
                <span>Mention recent rain, irrigation and any fertiliser already used.</span>
              </li>
            </ul>
          </section>

          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-1">How it works</h2>
            <p className="text-body-md text-ink-muted">
              Questions go to the SEED backend, which calls Gemini with a safety prompt. The API key
              stays on the server and is never sent to your browser. Answers keep uncertainty and do
              not include chemical dosages.
            </p>
            {demoDataMode && (
              <p className="mt-3 rounded-xl bg-amber-tint text-on-amber-tint px-3 py-2 text-label-md">
                Preview mode: if the backend is not running, replies are clearly labelled offline
                guidance, not live AI.
              </p>
            )}
          </section>

          <section className="surface-card p-5">
            <h2 className="font-headline text-headline-md text-ink mb-1">Not sure it is safe?</h2>
            <p className="text-body-md text-ink-muted mb-3">
              Suspected poisoning, a spreading disease or a large crop loss needs a person, not a
              chatbot.
            </p>
            <Link to="/plant-health" className="btn-secondary w-full">
              Ask an officer to review
            </Link>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
