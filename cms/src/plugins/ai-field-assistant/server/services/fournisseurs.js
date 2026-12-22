'use strict';

/**
 * Accès aux modèles par le Vercel AI SDK (paquets « ai », « @ai-sdk/anthropic » et
 * « @ai-sdk/openai », publiés en modules ES : chargés par import() à la demande).
 *
 * Seul point de contact avec les fournisseurs. urlDeBase est toujours l'adresse effective
 * (l'adresse officielle si rien n'est saisi) : la clé ne part que là où les réglages le disent.
 */

const chargerSdk = () => import('ai');

const creerModele = async ({ fournisseur, modele, cleApi, urlDeBase }) => {
  if (fournisseur === 'anthropic') {
    const { createAnthropic } = await import('@ai-sdk/anthropic');
    return createAnthropic({ apiKey: cleApi, baseURL: urlDeBase })(modele);
  }
  if (fournisseur === 'openai') {
    const { createOpenAI } = await import('@ai-sdk/openai');
    return createOpenAI({ apiKey: cleApi, baseURL: urlDeBase })(modele);
  }
  throw new Error(`Fournisseur non pris en charge : ${fournisseur}`);
};

/** Jetons ajoutés à maxOutputTokens pour un modèle qui raisonne. */
const MARGE_RAISONNEMENT = 4000;

/**
 * Options d'appel propres au modèle. Un modèle OpenAI qui raisonne (gpt-5, o4-mini…) compte
 * son raisonnement dans maxOutputTokens : avec les limites serrées d'un texte court, la
 * réponse peut sortir vide. On demande donc un effort faible (le SDK ne l'applique qu'aux
 * modèles qui raisonnent) et on ajoute une marge de jetons, sauf aux modèles que le
 * catalogue de @ai-sdk/openai déclare sans raisonnement. Le résumé du raisonnement, que
 * le SDK active avec l'effort, ne sert pas ici : il est coupé.
 */
const optionsDAppel = async ({ fournisseur, modele }) => {
  if (fournisseur !== 'openai') return { margeDeJetons: 0, options: {} };
  const { openaiModelCapabilities } = await import('@ai-sdk/openai');
  // Le catalogue ne connaît pas les versions datées (gpt-5-mini-2025-08-07) : on retire la date
  const raisonne = openaiModelCapabilities(modele.replace(/-\d{4}-\d{2}-\d{2}$/, ''))?.endpoints?.responses?.capabilities?.reasoning?.support;
  if (raisonne === false) return { margeDeJetons: 0, options: {} };
  return { margeDeJetons: MARGE_RAISONNEMENT, options: { reasoning: 'low', providerOptions: { openai: { reasoningSummary: null } } } };
};

// --- Liste des modèles disponibles (GET /v1/models, gratuit, sans jeton consommé) ---

/** Modèles OpenAI qui ne produisent pas de texte (audio, voix, image…), variantes spécialisées ou versions datées. */
const HORS_TEXTE_OPENAI = /(^gpt-live|audio|realtime|tts|transcribe|image|search|embedding|moderation|instruct|codex|healthcare|davinci|babbage|-\d{4}-\d{2}-\d{2}$|-\d{4}$)/;

const NOMBRE_MAX = 30;

/**
 * Modèles de texte proposés par le fournisseur pour cette clé, du plus récent au plus ancien.
 * En cas de refus, l'erreur porte statusCode (traitée par generation.traduireErreur).
 */
const listerModeles = async ({ fournisseur, cleApi, urlDeBase }) => {
  const base = String(urlDeBase).replace(/\/+$/, '');
  const entetes = fournisseur === 'anthropic' ? { 'x-api-key': cleApi, 'anthropic-version': '2023-06-01' } : { authorization: `Bearer ${cleApi}` };
  const reponse = await fetch(`${base}/models${fournisseur === 'anthropic' ? '?limit=100' : ''}`, { headers: entetes, signal: AbortSignal.timeout(15000) });
  if (!reponse.ok) throw Object.assign(new Error(`Liste des modèles refusée (HTTP ${reponse.status})`), { name: 'AI_APICallError', statusCode: reponse.status });
  const corps = await reponse.json();
  const liste = Array.isArray(corps?.data) ? corps.data : [];
  const date = (m) => (typeof m.created === 'number' ? m.created * 1000 : Date.parse(m.created_at ?? '') || 0);
  return liste
    .filter((m) => typeof m?.id === 'string')
    .filter((m) => fournisseur !== 'openai' || (/^(gpt-|o\d|chatgpt-)/.test(m.id) && !HORS_TEXTE_OPENAI.test(m.id)))
    .sort((a, b) => date(b) - date(a))
    .map((m) => m.id)
    .slice(0, NOMBRE_MAX);
};

module.exports = () => ({ chargerSdk, creerModele, optionsDAppel, listerModeles });
