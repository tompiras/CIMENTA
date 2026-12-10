// Rénovation d'appartement : réalisations alimentées automatiquement depuis l'accueil (voir locaux-professionnels-marseille.js).
import { autoFill, FILTERS } from './locaux-professionnels-marseille.js';
export const onRequestGet = autoFill('appartements', FILTERS.appart);
