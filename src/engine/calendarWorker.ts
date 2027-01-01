/**
 * Web Worker entrypoint for offloading multi-century / eon analytical calendar leaps
 * off the main UI thread.
 */

import { type CalendarLeapResult, executeCalendarLeap } from './calendar.ts';
import type { GameState } from './state.ts';

export interface CalendarWorkerRequest {
  readonly id: number;
  readonly state: GameState;
  readonly dtYears: number;
  readonly allowInterrupt?: boolean;
}

export interface CalendarWorkerResponse {
  readonly id: number;
  readonly result: CalendarLeapResult;
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = (event: MessageEvent<CalendarWorkerRequest>) => {
    const { id, state, dtYears, allowInterrupt } = event.data;
    const result = executeCalendarLeap(state, dtYears, { allowInterrupt });
    const response: CalendarWorkerResponse = { id, result };
    self.postMessage(response);
  };
}
