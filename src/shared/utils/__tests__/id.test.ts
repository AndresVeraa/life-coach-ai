import { dedupeIds, newId } from '../id';

describe('IDs únicos', () => {
  it('newId no repite en llamadas seguidas (mismo milisegundo)', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => newId()));
    expect(ids.size).toBe(1000);
  });

  it('dedupeIds conserva el primero y renombra los repetidos o vacíos', () => {
    const { items, changed } = dedupeIds([
      { id: '1700000000000', n: 1 },
      { id: '1700000000000', n: 2 },
      { id: '', n: 3 },
      { id: 'b', n: 4 },
    ]);
    expect(changed).toBe(true);
    expect(items[0].id).toBe('1700000000000');
    expect(items[3].id).toBe('b');
    expect(new Set(items.map((i) => i.id)).size).toBe(4);
    expect(items.every((i) => i.id)).toBe(true);
  });

  it('sin duplicados no cambia nada', () => {
    const input = [{ id: 'a' }, { id: 'b' }];
    const { items, changed } = dedupeIds(input);
    expect(changed).toBe(false);
    expect(items).toEqual(input);
  });
});
