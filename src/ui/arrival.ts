// What was just added by a scan, so the passport can show it landing.
export interface Arrival { ids: Set<string>; message: string }

let waiting: Arrival | undefined;

export const announce = (arrival: Arrival) => (waiting = arrival);

export function takeArrival() {
  const arrival = waiting;
  waiting = undefined;
  return arrival;
}
