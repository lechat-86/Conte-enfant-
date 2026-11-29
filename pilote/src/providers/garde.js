/* Garde de sécurité pour les essais réels : un seul destinataire autorisé, expéditeur de test imposé.
   Toute autre combinaison est refusée AVANT l'appel au prestataire (aucun e-mail ne peut partir ailleurs). */
import { ProviderError } from '../errors.js';

export function guardedProvider(inner, { allowedTo, allowedFromContains }) {
  const to = String(allowedTo).trim().toLowerCase();
  return {
    async send(m) {
      const ok = Array.isArray(m.to) && m.to.length === 1 && String(m.to[0]).trim().toLowerCase() === to &&
        !m.cc && !m.bcc && String(m.from).includes(allowedFromContains);
      if (!ok) throw new ProviderError('envoi refusé par la garde du mode test (destinataire ou expéditeur non autorisé)', { kind: 'garde', retryable: false });
      return inner.send(m);
    },
    retrieve: (id) => inner.retrieve(id)
  };
}
