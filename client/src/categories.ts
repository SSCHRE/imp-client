export interface Category {
  id: string;
  emoji: string;
}

export const categories: Category[] = [
  { id: 'easy', emoji: '🙂' },
  { id: 'trends', emoji: '🔥' },
  { id: 'world', emoji: '🌍' },
  { id: 'entertainment', emoji: '🎬' },
  { id: 'everyday', emoji: '🧺' },
  { id: 'animals', emoji: '🦊' },
  { id: 'sports', emoji: '⚽' },
  { id: 'school', emoji: '🎒' },
  { id: 'celebrations', emoji: '🎉' },
  { id: 'christmas', emoji: '🎄' },
  { id: 'celebrities', emoji: '⭐' },
  { id: 'spicy', emoji: '🌶️' },
  { id: 'food', emoji: '🍔' },
  { id: 'professions', emoji: '👷' },
  { id: 'internet', emoji: '📱' },
  { id: 'retro', emoji: '📼' },
  { id: 'emotions', emoji: '😢' },
  { id: 'fantasy', emoji: '🐉' },
  { id: 'dating', emoji: '💘' },
];

export function findCategory(id: string) {
  return categories.find((c) => c.id === id);
}
