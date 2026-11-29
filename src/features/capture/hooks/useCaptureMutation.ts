import { useMutation } from '@tanstack/react-query';
import type { CaptureRequest, CaptureResponse } from '../../../../server/src/contracts/index';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function useCaptureMutation() {
  return useMutation<CaptureResponse, Error, string>({
    mutationFn: async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) {
        throw new Error('Please enter your work notes before processing.');
      }

      const payload: CaptureRequest = {
        rawText: trimmed,
        saveToHistory: true,
      };

      const response = await fetch(`${API_BASE_URL}/api/capture`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }).catch((netErr) => {
        throw new Error(
          `Cannot connect to backend server at ${API_BASE_URL}. Ensure the server is running (npm run dev in server/).`
        );
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with error status ${response.status}`);
      }

      const data: CaptureResponse = await response.json();
      return data;
    },
  });
}
