/**
 * Break's views (critique P1 brief, item 7). Break shows its message, then, in the same place, one of the two
 * grown-up panels: the check before "Add time" and the check before "Switch player". Each check has its own
 * way out: Cancel goes back to Break, and a right answer goes on (to the add time panel, or to Who's playing).
 */
export type BreakView = 'break' | 'gate' | 'switch' | 'extend';

export type BreakEvent = 'addTime' | 'switchPlayer' | 'cancel' | 'pass' | 'keepBreak';

/** Where a pass from the switch check goes. Who's playing is unchanged; a child at the limit lands on Break again. */
export const SWITCH_PASS_PATH = '/players';

/** The intro line under the heading of the switch check. */
export const SWITCH_INTRO = 'A grown-up answers, then picks who plays next.';

/** The view after `event`, and the path to go to, if the event leaves Break. */
export function nextBreakView(view: BreakView, event: BreakEvent): { view: BreakView; go?: string } {
  switch (event) {
    case 'addTime':
      return { view: 'gate' };
    case 'switchPlayer':
      return { view: 'switch' };
    case 'cancel':
    case 'keepBreak':
      return { view: 'break' };
    case 'pass':
      if (view === 'gate') return { view: 'extend' };
      if (view === 'switch') return { view: 'switch', go: SWITCH_PASS_PATH };
      return { view };
  }
}
