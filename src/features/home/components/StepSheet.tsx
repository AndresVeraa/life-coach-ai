import React from 'react';
import { BottomSheet } from '@/shared/ui';
import { CONCEPTS } from '@/shared/copy/vocabulary';
import type { Step } from '@/features/goals/goals.types';
import { StepForm } from './StepForm';

interface Props {
  visible: boolean;
  onClose: () => void;
  dateKey: string;
  dateLabel: string;
  /** Paso que se edita */
  step: Step | null;
  timeHint?: string;
}

/** Editar un paso desde Hoy (crear se hace en la hoja del botón +). */
export function StepSheet({ visible, onClose, dateKey, dateLabel, step, timeHint }: Props) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={step ? `Editar ${CONCEPTS.paso.singular.toLowerCase()}` : CONCEPTS.paso.newLabel}
      subtitle={`Para ${dateLabel}`}
    >
      {/* key: el formulario se reinicia con cada paso que se abre */}
      {visible ? <StepForm key={step?.id ?? 'new'} dateKey={dateKey} step={step} timeHint={timeHint} onDone={onClose} /> : null}
    </BottomSheet>
  );
}
