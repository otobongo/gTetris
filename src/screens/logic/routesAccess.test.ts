/**
 * The route rule for games by age (age-split brief, item 8): every address of a game hidden for the
 * active child settles on Home in one replace, before the game's screen could mount.
 */
import { describe, expect, it } from 'vitest';
import { unlockPoints } from '../../games/access';
import { GAMES, getGame } from '../../games/registry';
import { createProgressStore, findPlayer, type AgeBand, type KeyValueStorage } from '../../shared/progress';
import { LEGACY_ROUTES, splitPath } from '../../shared/router';
import { planRoute } from './routes';

const NOON = new Date(2026, 11, 11, 12, 0).getTime();

function setup(band: AgeBand = '3-4', active = true) {
  const data = new Map<string, string>();
  const storage: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  let n = 0;
  const store = createProgressStore({ storage, now: () => NOON, newId: () => `id-${++n}`, events: null });
  const leo = store.addPlayer({ name: 'Leo', ageBand: band, color: 'orange', dailyLimit: 30 });
  store.setActivePlayer(active ? leo.id : null);
  const plan = (hash: string) => planRoute(splitPath(hash), store.getState(), NOON);
  const player = () => findPlayer(store.getState(), leo.id)!;
  return { store, leo, plan, player };
}

const HOME = { redirect: '/', path: '/', route: { name: 'home' } };

describe('a game hidden for the active child goes Home (8.1)', () => {
  it('a new child of 3 to 4: every address of Color Mixer and Brick Drop settles on Home in one replace', () => {
    const { plan } = setup('3-4');
    for (const h of ['#/game/mixer', '#/game/mixer/1', '#/game/mixer/levels', '#/drop', '#/drop/3', '#/game/drop', '#/game/drop/1', '#/game/drop/levels']) {
      expect(plan(h), h).toMatchObject(HOME);
    }
  });

  it('the same for every game that starts hidden at 3 to 4, an out-of-range level and odd forms included', () => {
    const { plan } = setup('3-4');
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop']) {
      for (const h of [`#/game/${id}`, `#/game/${id}/1`, `#/game/${id}/2`, `#/game/${id}/99`, `#/game/${id}/0`, `#/game/${id}/levels`, `#/game/${id}?x=1`, `#/game/${id.toUpperCase()}`, `#/game/${encodeURIComponent(id).replace(id[0], `%${id.charCodeAt(0).toString(16)}`)}`]) {
        expect(plan(h).route, h).toEqual({ name: 'home' });
        expect(plan(h).redirect, h).toBe('/');
      }
    }
  });

  it('an open game still opens its level', () => {
    const { plan } = setup('3-4');
    expect(plan('#/game/sorter')).toMatchObject({ redirect: '/game/sorter/1', route: { name: 'game', id: 'sorter' } });
    expect(plan('#/game/sorter/1').redirect).toBeNull();
    for (const id of ['pattern', 'letters', 'escape']) expect(plan(`#/game/${id}`).redirect, id).toBe(`/game/${id}/1`);
    expect(plan('#/slide/2').redirect).toBe('/game/escape/1');
    expect(plan('#/letters').redirect).toBe('/game/letters/1');
  });

  it('at 25 points Color Mixer opens at Level 1, and Number Line-up still goes Home', () => {
    const { store, plan, player } = setup('3-4');
    for (const g of ['sorter', 'pattern']) for (let i = 0; i < 3; i++) store.recordStars(g, i, 3);
    expect(unlockPoints(player())).toBe(28);
    expect(plan('#/game/mixer').redirect).toBe('/game/mixer/1');
    expect(plan('#/game/mixer/1').redirect).toBeNull();
    expect(plan('#/game/numbers')).toMatchObject(HOME);
  });

  it('a game with a star stays reachable at 3 to 4 (played)', () => {
    const { store, plan } = setup('3-4');
    store.recordStars('drop', 0, 1);
    expect(plan('#/game/drop').redirect).toBe('/game/drop/2');
    expect(plan('#/drop/1').route).toMatchObject({ name: 'game', id: 'drop' });
  });

  it('Hide on Brick Escape at 7 to 8 sends every Brick Escape address Home', () => {
    const { store, plan } = setup('7-8');
    expect(plan('#/game/escape').redirect).toBe('/game/escape/1');
    store.setGameOverride('escape', 'hide');
    for (const h of ['#/game/escape', '#/game/escape/1', '#/game/escape/levels', '#/slide', '#/slide/2']) expect(plan(h), h).toMatchObject(HOME);
    // By age again brings it back.
    store.setGameOverride('escape', null);
    expect(plan('#/game/escape').redirect).toBe('/game/escape/1');
  });

  it('Show at 3 to 4 opens Brick Drop', () => {
    const { store, plan } = setup('3-4');
    store.setGameOverride('drop', 'show');
    expect(plan('#/game/drop').redirect).toBe('/game/drop/1');
    expect(plan('#/drop/3').redirect).toBe('/game/drop/1');
  });

  it('a 9 to 10 Extra play game opens: it is on Home', () => {
    const { plan } = setup('9-10');
    expect(plan('#/game/sorter').redirect).toBe('/game/sorter/7');
    expect(plan('#/game/mixer').redirect).toBe('/game/mixer/4');
  });

  it('a hidden game with the limit used up goes to Break, with Home to resume', () => {
    const { store, plan } = setup('3-4');
    store.addMinutesPlayed(30);
    expect(plan('#/game/drop')).toMatchObject({ redirect: '/break', path: '/', route: { name: 'home' } });
    expect(plan('#/drop/3')).toMatchObject({ redirect: '/break', path: '/' });
    // an open game resumes into its level, as today
    expect(plan('#/game/sorter')).toMatchObject({ redirect: '/break', path: '/game/sorter/1' });
  });

  it('the grown-up level picker of a hidden game still opens', () => {
    const { leo, plan } = setup('3-4');
    for (const id of ['mixer', 'drop']) {
      const h = `#/settings/levels/${id}/${leo.id}`;
      expect(plan(h), h).toMatchObject({ redirect: null, route: { name: 'levelPicker', game: id, playerId: leo.id } });
    }
  });

  it('with no active player every game opens as today', () => {
    const { plan } = setup('3-4', false);
    for (const g of GAMES) expect(plan(`#/game/${g.id}`).redirect, g.id).toBe(`/game/${g.id}/1`);
    expect(plan('#/drop/3').route).toMatchObject({ name: 'game', id: 'drop' });
  });

  it('reads the active child: another child of 3 to 4 with a hidden game does not hide it for a 7 to 8 child', () => {
    const { store, plan } = setup('3-4');
    const maya = store.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    expect(plan('#/game/drop')).toMatchObject(HOME);
    store.setActivePlayer(maya.id);
    expect(plan('#/game/drop').redirect).toBe('/game/drop/1');
  });
});

/* ---------- Test review (batch 1): gaps ---------- */

/** Every address form of one game: plain, with a level, the old grid, slashes, and the old path when it has one. */
function forms(id: string): string[] {
  const out = [
    `#/game/${id}`,
    `#/game/${id}/`,
    `#game/${id}`,
    `/game/${id}`,
    `game/${id}`,
    `#//game//${id}`,
    `#/game/${id}/1`,
    `#/game/${id}/3`,
    `#/game/${id}/3/`,
    `#/game/${id}/levels`,
    `#/game/${id}/levels/`,
  ];
  for (const [old, game] of Object.entries(LEGACY_ROUTES)) if (game === id) out.push(`#/${old}`, `#/${old}/`, `#/${old}/3`, `#/${old}/levels`, `#/${old}/0`);
  return out;
}

describe('every address form of a hidden game settles on Home', () => {
  it('each form, for every game hidden at 3 to 4, gives Home in one replace', () => {
    const { plan } = setup('3-4');
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop']) {
      for (const h of forms(id)) expect(plan(h), h).toMatchObject({ redirect: '/', route: { name: 'home' } });
    }
  });

  it('the same forms of a game hidden by a grown-up, in every band and for every game, Brick Escape and Letter Builder old paths included', () => {
    for (const band of ['3-4', '5-6', '7-8', '9-10'] as const) {
      for (const g of GAMES) {
        const { store, plan } = setup(band);
        store.setGameOverride(g.id, 'hide');
        for (const h of forms(g.id)) expect(plan(h), `${band} ${h}`).toMatchObject({ redirect: '/', route: { name: 'home' } });
      }
    }
  });

  it('the same forms of a shown game never settle on Home', () => {
    for (const band of ['3-4', '5-6', '7-8', '9-10'] as const) {
      for (const g of GAMES) {
        const { store, plan } = setup(band);
        store.setGameOverride(g.id, 'show');
        for (const h of forms(g.id)) {
          const out = plan(h);
          // '#/game/<id>/0' and '#/drop/0' are not levels: those go Home as unknown paths, as before.
          if (/\/0$/.test(h)) continue;
          expect(out.route, `${band} ${h}`).toMatchObject({ name: 'game', id: g.id });
        }
      }
    }
  });

  it('letter case and odd ids never open a hidden game: they are unknown paths', () => {
    const { plan } = setup('3-4');
    for (const h of ['#/GAME/drop', '#/Game/drop', '#/game/Drop', '#/game/DROP/1', '#/DROP', '#/Drop/3', '#/game/drop%20', '#/game/%64rop', '#/game/drop?level=1', '#/game/drop/1?x=1', '#/game/drop#x']) {
      expect(plan(h).route, h).toEqual({ name: 'home' });
    }
  });

  it('an unknown game id goes Home, even with a stored Show for it', () => {
    const { store, plan } = setup('3-4');
    store.setGameOverride('chess', 'show');
    for (const h of ['#/game/chess', '#/game/chess/1', '#/game/chess/levels', '#/chess', '#/game/slide']) expect(plan(h).route, h).toEqual({ name: 'home' });
  });

  it("a grown-up's Hide set through the old key 'slide' sends every Brick Escape address Home", () => {
    const { store, plan } = setup('7-8');
    store.setGameOverride('slide', 'hide');
    for (const h of forms('escape')) expect(plan(h), h).toMatchObject(HOME);
  });

  it('Hide on Letter Builder at 9 to 10 sends its old paths Home too', () => {
    const { store, plan } = setup('9-10');
    expect(plan('#/letters').redirect).toMatch(/^\/game\/letters\/\d+$/);
    store.setGameOverride('letters', 'hide');
    for (const h of ['#/letters', '#/letters/3', '#/letters/levels', '#/game/letters', '#/game/letters/levels']) expect(plan(h), h).toMatchObject(HOME);
  });
});

describe('the route follows what opens and hides a game', () => {
  it('Show on each game that starts hidden at 3 to 4 opens its Level 1', () => {
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop']) {
      const { store, plan } = setup('3-4');
      store.setGameOverride(id, 'show');
      expect(plan(`#/game/${id}`).redirect, id).toBe(`/game/${id}/1`);
    }
  });

  it('a star in each game that starts hidden at 3 to 4 keeps its address open', () => {
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop']) {
      const { store, plan } = setup('3-4');
      store.recordStars(id, 0, 1);
      expect(plan(`#/game/${id}`).route, id).toMatchObject({ name: 'game', id });
    }
  });

  it('each threshold opens its address exactly at its points', () => {
    // Stars in the four start games, never a whole chapter (each chapter's last level stays empty), to exactly n points.
    const starsTo = (store: ReturnType<typeof setup>['store'], n: number) => {
      let left = n;
      for (const id of ['escape', 'letters', 'pattern', 'sorter']) {
        const weight = id === 'escape' ? 2 : 1;
        for (const c of getGame(id)!.meta!.chapters) {
          for (let level = c.start; level < c.start + c.count - 1; level++) {
            const s = Math.min(3, Math.floor(left / weight));
            if (s <= 0) continue;
            store.recordStars(id, level, s);
            left -= s * weight;
          }
        }
      }
      expect(left).toBe(0);
    };
    for (const [id, n] of [['mixer', 25], ['numbers', 55], ['builder', 90], ['math', 130], ['drop', 175]] as const) {
      const below = setup('3-4');
      starsTo(below.store, n - 1);
      expect(unlockPoints(below.player()), id).toBe(n - 1);
      expect(below.plan(`#/game/${id}`), `${id} at ${n - 1}`).toMatchObject(HOME);
      const reached = setup('3-4');
      starsTo(reached.store, n);
      expect(unlockPoints(reached.player()), id).toBe(n);
      expect(reached.plan(`#/game/${id}`).redirect, `${id} at ${n}`).toBe(`/game/${id}/1`);
    }
  });

  it('after a progress reset, a game opened by points goes Home again; a game a grown-up showed stays', () => {
    const { store, leo, plan } = setup('3-4');
    for (const g of ['sorter', 'pattern']) for (let i = 0; i < 3; i++) store.recordStars(g, i, 3);
    store.setGameOverride('drop', 'show');
    expect(plan('#/game/mixer').redirect).toBe('/game/mixer/1');
    store.resetPlayerProgress(leo.id);
    expect(plan('#/game/mixer')).toMatchObject(HOME);
    expect(plan('#/game/drop').redirect).toBe('/game/drop/1');
  });

  it('after "Start Brick Drop over", a game open only by its stars goes Home again', () => {
    const { store, plan } = setup('3-4');
    store.recordStars('drop', 0, 2);
    expect(plan('#/game/drop').route).toMatchObject({ name: 'game', id: 'drop' });
    store.resetGame('drop');
    expect(plan('#/game/drop')).toMatchObject(HOME);
  });

  it('moving a child down to 3 to 4 sends the games that start hidden Home, and moving up brings them back', () => {
    const { store, leo, plan } = setup('7-8');
    expect(plan('#/game/builder').route).toMatchObject({ name: 'game', id: 'builder' });
    store.updatePlayer(leo.id, { ageBand: '3-4' });
    expect(plan('#/game/builder')).toMatchObject(HOME);
    store.updatePlayer(leo.id, { ageBand: '9-10' });
    expect(plan('#/game/builder').route).toMatchObject({ name: 'game', id: 'builder' });
  });

  it('an override written by another tab applies at the next plan', () => {
    const data = new Map<string, string>();
    const storage: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    let n = 0;
    const tabA = createProgressStore({ storage, now: () => NOON, newId: () => `id-${++n}`, events: null });
    const maya = tabA.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    tabA.setActivePlayer(maya.id);
    const tabB = createProgressStore({ storage, now: () => NOON, newId: () => `x-${++n}`, events: null });
    tabB.setGameOverride('escape', 'hide', maya.id);
    expect(planRoute(splitPath('#/game/escape'), tabA.getState(), NOON).redirect).toBe('/game/escape/1');
    tabA.reload();
    expect(planRoute(splitPath('#/game/escape'), tabA.getState(), NOON)).toMatchObject(HOME);
  });

  it('Home and the other screens are not touched by the rule', () => {
    const { store, plan, leo } = setup('3-4');
    for (const g of GAMES) store.setGameOverride(g.id, 'hide');
    for (const h of ['#/', '#/home', '#/stickers', '#/settings', '#/players', '#/help']) expect(plan(h).redirect, h).toBeNull();
    expect(plan(`#/settings/levels/sorter/${leo.id}`).redirect).toBeNull();
  });
});
