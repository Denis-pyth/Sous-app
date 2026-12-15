import { useMutation } from '@tanstack/react-query';
import type { CaptureRequest, CaptureResponse, StandupFormat } from '../../../types/contracts';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface CaptureMutationInput {
  rawText: string;
  format?: StandupFormat;
}

export function useCaptureMutation() {
  return useMutation<CaptureResponse, Error, CaptureMutationInput>({
    mutationFn: async ({ rawText, format = 'concise_slack' }: CaptureMutationInput) => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        throw new Error('Please enter your work notes before processing.');
      }

      const payload: CaptureRequest = {
        rawText: trimmed,
        saveToHistory: true,
        format,
      };

      const response = await fetch(`${API_BASE_URL}/api/capture`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      }).catch(() => {
        throw new Error(
          'SEKH is momentarily reconnecting. Your draft is safely saved locally — please try again in a few seconds.'
        );
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(
          errData.error ||
            'Could not compile your update right now. Your draft is safely saved locally — please try again shortly.'
        );
      }

      const data: CaptureResponse = await response.json();
      return data;
    },
  });
}
