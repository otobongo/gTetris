/**
 * The route rule for games by age (age-split brief, item 8): every address of a game hidden for the
 * active child settles on Home in one replace, before the game's screen could mount.
 */
import { describe, expect, it } from 'vitest';
import { unlockPoints } from '../../games/access';
import { GAMES } from '../../games/registry';
import { createProgressStore, findPlayer, type AgeBand, type KeyValueStorage } from '../../shared/progress';
import { splitPath } from '../../shared/router';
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
