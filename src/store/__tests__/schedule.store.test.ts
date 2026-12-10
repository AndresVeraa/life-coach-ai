import { migrateScheduleState, useScheduleStore } from '../schedule.store';

const THU = '2026-12-10';

describe('migración a compromisos (v1 → v2)', () => {
  it('los bloques existentes pasan a semanales y el cumplido a su última ocurrencia', () => {
    const v1 = {
      blocks: [
        { id: 'a', dayIndex: 1, startHour: 8, duration: 1, title: 'Clase', color: '#fff', type: 'class', completed: true },
        { id: 'b', dayIndex: 4, startHour: 9, duration: 1, title: 'Gym', color: '#fff', type: 'other', completed: false },
      ],
    };
    const out = migrateScheduleState(v1, 1, THU) as { blocks: Record<string, unknown>[] };
    expect(out.blocks[0]).toMatchObject({ repeatsWeekly: true, date: null, completedDates: ['2026-12-07'] });
    expect(out.blocks[0]).not.toHaveProperty('completed');
    expect(out.blocks[1]).toMatchObject({ repeatsWeekly: true, completedDates: [] });
  });

  it('v0 además reasigna IDs repetidos', () => {
    const v0 = {
      blocks: [
        { id: 'x', dayIndex: 1, startHour: 8, duration: 1, title: 'A', color: '#fff', type: 'class', completed: false },
        { id: 'x', dayIndex: 2, startHour: 8, duration: 1, title: 'B', color: '#fff', type: 'class', completed: false },
      ],
    };
    const out = migrateScheduleState(v0, 0, THU) as { blocks: { id: string }[] };
    expect(new Set(out.blocks.map((b) => b.id)).size).toBe(2);
  });
});

describe('acciones de compromisos', () => {
  beforeEach(() => useScheduleStore.setState({ blocks: [] }));

  it('un compromiso nuevo es de una sola vez por defecto', () => {
    const id = useScheduleStore.getState().addBlock({
      title: 'Médico', date: THU, startHour: 10, duration: 1, color: '#fff', type: 'other',
    });
    const b = useScheduleStore.getState().blocks.find((x) => x.id === id)!;
    expect(b).toMatchObject({ repeatsWeekly: false, date: THU, dayIndex: 4 });
    expect(useScheduleStore.getState().getBlocksForDate('2026-12-17')).toHaveLength(0);
  });

  it('dejar de repetir lo fija al día que se está viendo', () => {
    const { addBlock, setRepeatsWeekly, toggleCompleted } = useScheduleStore.getState();
    const id = addBlock({ title: 'Inglés', date: '2026-12-03', repeatsWeekly: true, startHour: 18, duration: 1, color: '#fff', type: 'class' });
    toggleCompleted(id, '2026-12-03');
    toggleCompleted(id, THU);
    expect(useScheduleStore.getState().getBlocksForDate('2026-12-17')).toHaveLength(1);
    setRepeatsWeekly(id, false, THU);
    const b = useScheduleStore.getState().blocks[0];
    expect(b).toMatchObject({ repeatsWeekly: false, date: THU, completedDates: [THU] });
    expect(useScheduleStore.getState().getBlocksForDate('2026-12-17')).toHaveLength(0);
  });
});
