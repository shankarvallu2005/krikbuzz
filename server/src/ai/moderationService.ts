import { askGroq } from './groqClient';

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

const ALLOW: ModerationResult = { allowed: true };

/**
 * Local guardrails that always run, even without a Groq API key.
 * Covers profanity, slurs, hate speech, threats and targeted harassment.
 */
const ABUSE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern:
      /\b(f+u+c*k*|fuk|fck|fu|sh+i+t|shit|b+i+t+c*h|bastard|bitch|motherf[uv]?ck\w*|c+u+n+t|wanker|bollocks|arsehole|asshole|piss off|bloody hell)\b/i,
    reason: 'Profanity is not allowed',
  },
  {
    pattern:
      /\b(n[i1]gg\w*|f[a4]gg\w*|k[i1]ke|sp[i1]c|ch[i1]nk|p[a4]ki|raghead|sand nigger|retard\w*|tr[a4]nn\w*)\b/i,
    reason: 'Hate speech is not allowed',
  },
  {
    pattern:
      /\b(kill (you|yourself|him|her|them)|go die|drop dead|hang yourself|i will hurt you|i'll hurt you|death threat|rape|murder you)\b/i,
    reason: 'Threats are not allowed',
  },
  {
    pattern:
      /\b(you (are|'re) (an? )?(idiot|moron|stupid|dumb|trash|useless|loser|scum|ugly|pathetic|garbage)|shut (up|your mouth)|go to hell|hate you|stfu|idiot|moron)\b/i,
    reason: 'Harassment is not allowed',
  },
];

function decodeLeetspeak(text: string): string {
  return text
    .replace(/\bf[*._-]{2,}(?=\s|$|[!?.,])/gi, 'fuck')
    .replace(/\bf[*._-]?u[*._-]?c[*._-]?k\b/gi, 'fuck')
    .replace(/\bs[*._-]?h[*._-]?[i1][*._-]?t\b/gi, 'shit')
    .replace(/\bs[*._-]{2,}t\b/gi, 'shit')
    .replace(/[@410573]/g, (char) =>
      ({ '@': 'a', '4': 'a', '0': 'o', '1': 'i', '5': 's', '7': 't', '3': 'e' })[char] ?? char,
    );
}

function normalize(text: string): string {
  return decodeLeetspeak(
    text
      .toLowerCase()
      .replace(/[\u200b-\u200f\ufeff]/g, ''),
  )
    .replace(/([a-z])\1{2,}/g, '$1$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Synchronous, deterministic abuse check used as the floor for moderation. */
export function checkLocalAbuse(text: string): ModerationResult {
  const normalized = normalize(text);
  if (!normalized) return { allowed: false, reason: 'Message cannot be empty' };
  for (const { pattern, reason } of ABUSE_PATTERNS) {
    if (pattern.test(normalized)) return { allowed: false, reason };
  }
  return ALLOW;
}

/**
 * AI moderation via Groq with a deterministic local fallback.
 * Returns { allowed: false } on abuse (HTTP 422 at the controller), and never throws.
 */
export async function moderateChat(text: string): Promise<ModerationResult> {
  const local = checkLocalAbuse(text);
  if (!local.allowed) return local;

  const verdict = await askGroq(
    [
      {
        role: 'system',
        content:
          'You are a chat moderator for a cricket fan app. Reply with exactly one word: BLOCK if the message contains abuse, hate speech, profanity, threats or targeted harassment; otherwise ALLOW. Fan passion, cheering and cricket banter are ALLOW.',
      },
      { role: 'user', content: text },
    ],
    1200,
  );
  if (!verdict) return ALLOW;
  const first = verdict.trim().toUpperCase().split(/\s+/)[0];
  if (first === 'BLOCK') return { allowed: false, reason: 'Message blocked by AI moderation' };
  return ALLOW;
}
