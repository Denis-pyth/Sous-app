import { useMutation } from '@tanstack/react-query';
import { toFriendlyError } from '../../../lib/friendlyError';
import type { CaptureRequest, CaptureResponse, StandupFormat } from '../../../types/contracts';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface CaptureMutationInput {
  rawText: string;
  format?: StandupFormat;
}

export class CaptureError extends Error {
  status?: number;
  requiresAuth?: boolean;

  constructor(message: string, options?: { status?: number; requiresAuth?: boolean }) {
    super(message);
    this.name = 'CaptureError';
    this.status = options?.status;
    this.requiresAuth = options?.requiresAuth;
  }
}

export function useCaptureMutation() {
  return useMutation<CaptureResponse, CaptureError, CaptureMutationInput>({
    mutationFn: async ({ rawText, format = 'concise_slack' }: CaptureMutationInput) => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        throw new CaptureError('Please enter your work notes before processing.');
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
        throw new CaptureError(
          'SEKH is momentarily reconnecting. Your draft is safely saved locally — please try again in a few seconds.'
        );
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new CaptureError(
          toFriendlyError(
            errData.error,
            'Could not compile your update right now. Your draft is saved locally — try again in a moment.'
          ),
          {
            status: response.status,
            requiresAuth: Boolean(response.status === 429 && errData.requiresAuth),
          }
        );
      }

      const data: CaptureResponse = await response.json();
      return data;
    },
  });
}
