let pending = 0;
const listeners = new Set();

export const isRequestPending = () => pending > 0;

export function subscribeToRequests(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  listeners.forEach((listener) => listener());
}

export async function trackRequest(send) {
  pending += 1;
  try {
    if (pending === 1) notify();
    return await send();
  } finally {
    pending -= 1;
    if (pending === 0) notify();
  }
}
