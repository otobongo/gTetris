/** Support questions. The account answers promise sync and deletion on every device only when a real provider is active. */
export interface Faq {
  q: string;
  a: string;
}

/** The support address. Plain text on the Support screen; only the 2 second hold opens the mail app. */
export const SUPPORT_EMAIL = 'support@centrapps.com';

/** The reply time to show under the hold. The owner gave none, so it stays empty and nothing is shown. */
export const REPLY_TIME = '';

/** The line above the hold. A family account email is asked for only once accounts are on. */
export function supportLine(accountsActive: boolean): string {
  return accountsActive
    ? `Write to ${SUPPORT_EMAIL}. Include your family account email and the device you use.`
    : `Write to ${SUPPORT_EMAIL}. Include the device you use.`;
}

export function helpFaqs(accountsActive: boolean): Faq[] {
  return [
    { q: 'How do I add a child?', a: 'Open Settings, tap Add a child, then enter a first name and age.' },
    { q: 'Why doesn’t my child need a password?', a: 'Children tap their brick on Who’s playing. Only grown-ups sign in.' },
    accountsActive
      ? { q: 'How do I use Brickwise on another device?', a: 'Sign in with the same family account on each device. Stars, levels and stickers stay in sync.' }
      : { q: 'How do I use Brickwise on another device?', a: 'Not yet. Family accounts are coming soon; until then, progress stays on the device it was made on.' },
    { q: 'What happens when the game timer runs out?', a: 'The game keeps going, and the level can get at most 2 stars. Ages 3 to 6 play with a sand timer that never costs a star.' },
    { q: 'How do I change the daily play limit?', a: 'In Settings, under your child’s game timer. When time is up, your child sees a break screen, where you can add time for today.' },
    { q: 'How do I reset progress?', a: 'In Settings, under Progress. A reset can’t be undone.' },
    { q: 'How does my child replay a level?', a: 'In Settings, under Progress, tap the game and pick the level. Children can’t pick levels themselves.' },
    {
      q: 'Why does my child see only some games?',
      a: 'Ages 3 to 4 start with four games, and more open as your child earns stars. Ages 9 to 10 find four easier games under Extra play. In Settings, under your child’s games, you can show or hide any game.',
    },
    accountsActive
      ? { q: 'How do I delete my account?', a: 'In Settings, tap Delete my account. This removes every child’s stars, levels and stickers on every device.' }
      : { q: 'How do I delete my account?', a: 'In Settings, tap Delete my account. This removes every child’s stars, levels and stickers from this device.' },
  ];
}
