/** Erreur renvoyée par un prestataire d'envoi. retryable=true : l'issue est inconnue ou temporaire. */
export class ProviderError extends Error {
  constructor(message, { kind = 'http', status = 0, retryable = true } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.kind = kind;       // 'timeout' | 'network' | 'http'
    this.status = status;
    this.retryable = retryable;
  }
}
