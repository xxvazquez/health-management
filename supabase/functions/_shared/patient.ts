// Supabase signs each call to the database itself. When the two clocks differ a
// little, the database refuses the call with "JWT issued at future".

const WAITS = [1000, 2000, 3000];

/** A fetch that tries such a call again a little later. It was refused before anything was read or written, so nothing happens twice. */
export const patientFetch = (send: typeof fetch = fetch, waits = WAITS): typeof fetch => async (...call) => {
  for (const wait of waits) {
    const answer = await send(...call);
    if (answer.status !== 401 || !(await answer.clone().text()).includes("issued at future")) return answer;
    await new Promise((done) => setTimeout(done, wait));
  }
  return send(...call);
};
