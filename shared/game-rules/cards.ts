/** Standard 52-card deck helpers shared by War and Blackjack. */
export type Suit = '♠' | '♥' | '♦' | '♣';
export const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];

export interface PlayingCard {
  /** 2–14 (11 J, 12 Q, 13 K, 14 A) */
  rank: number;
  suit: Suit;
}

export const rankLabel = (r: number) => (r <= 10 ? String(r) : ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[r]);

export function standardDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++) deck.push({ rank, suit });
  return deck;
}
