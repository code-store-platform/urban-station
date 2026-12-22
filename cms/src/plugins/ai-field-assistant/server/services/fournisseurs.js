'use strict';

/**
 * Accès aux modèles par le Vercel AI SDK (paquets « ai », « @ai-sdk/anthropic » et
 * « @ai-sdk/openai », publiés en modules ES : chargés par import() à la demande).
 *
 * creerModele est le seul point de contact avec les fournisseurs : les tests le
 * remplacent par un modèle simulé (MockLanguageModelV4 de « ai/test »).
 */

const chargerSdk = () => import('ai');

const creerModele = async ({ fournisseur, modele, cleApi, urlDeBase }) => {
  if (fournisseur === 'anthropic') {
    const { createAnthropic } = await import('@ai-sdk/anthropic');
    return createAnthropic({ apiKey: cleApi, ...(urlDeBase ? { baseURL: urlDeBase } : {}) })(modele);
  }
  if (fournisseur === 'openai') {
    const { createOpenAI } = await import('@ai-sdk/openai');
    return createOpenAI({ apiKey: cleApi, ...(urlDeBase ? { baseURL: urlDeBase } : {}) })(modele);
  }
  throw new Error(`Fournisseur non pris en charge : ${fournisseur}`);
};

// --- Liste des modèles disponibles (GET /v1/models, gratuit, sans jeton consommé) ---

const URLS_OFFICIELLES = { anthropic: 'https://api.anthropic.com/v1', openai: 'https://api.openai.com/v1' };

/** Modèles OpenAI qui ne produisent pas de texte (audio, voix, image…), variantes spécialisées ou versions datées. */
const HORS_TEXTE_OPENAI = /(^gpt-live|audio|realtime|tts|transcribe|image|search|embedding|moderation|instruct|codex|healthcare|davinci|babbage|-\d{4}-\d{2}-\d{2}$|-\d{4}$)/;

const NOMBRE_MAX = 30;

/**
 * Modèles de texte proposés par le fournisseur pour cette clé, du plus récent au plus ancien.
 * En cas de refus, l'erreur porte statusCode (traitée par generation.traduireErreur).
 */
const listerModeles = async ({ fournisseur, cleApi, urlDeBase }) => {
  const base = String(urlDeBase || URLS_OFFICIELLES[fournisseur] || '').replace(/\/+$/, '');
  if (!base) return null;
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

module.exports = () => ({ chargerSdk, creerModele, listerModeles });
