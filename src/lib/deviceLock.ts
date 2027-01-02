/** Asks for Face ID, Touch ID, a fingerprint or the code of the phone, through a passkey that this device makes the first time.
 * It shows that the owner of the phone is there, and proves nothing to a server. */

const keyFor = (owner: string) => `lauva-device-lock ${owner}`;
/** In the answer of the device: the person was recognised, and not only there. */
const RECOGNISED = 0x04;

const random = () => crypto.getRandomValues(new Uint8Array(32));
const toText = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const toBytes = (text: string) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

/** Whether the answer of a device says that the person was recognised. */
export const recognised = (answer: ArrayBuffer | undefined) => answer !== undefined && answer.byteLength > 32 && (new Uint8Array(answer)[32] & RECOGNISED) !== 0;

/** Makes the passkey, for which the device asks by itself. A new one takes the place of the one before. */
async function make(owner: string): Promise<boolean> {
  const made = (await navigator.credentials.create({
    publicKey: {
      challenge: random(),
      rp: { name: "Lauva" },
      user: { id: new TextEncoder().encode(owner), name: "Journal", displayName: "Journal" },
      pubKeyCredParams: [-7, -257].map((alg) => ({ type: "public-key", alg })),
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
    },
  })) as PublicKeyCredential | null;
  if (!made || !recognised((made.response as AuthenticatorAttestationResponse).getAuthenticatorData())) return false;
  window.localStorage.setItem(keyFor(owner), toText(made.rawId));
  return true;
}

async function askFor(id: string): Promise<boolean> {
  const used = (await navigator.credentials.get({ publicKey: { challenge: random(), allowCredentials: [{ type: "public-key", id: toBytes(id), transports: ["internal"] }], userVerification: "required" } })) as PublicKeyCredential | null;
  return recognised((used?.response as AuthenticatorAssertionResponse | undefined)?.authenticatorData);
}

/** Whether the owner of this device is there. False when it can’t tell, or was told to stop. Only right after a tap. */
export async function isOwner(owner: string): Promise<boolean> {
  try {
    const id = window.localStorage.getItem(keyFor(owner));
    return await (id ? askFor(id) : make(owner));
  } catch {
    return false;
  }
}

/** Takes the passkey off this device, so that the next time makes another. */
export const forgetDeviceLock = (owner: string) => window.localStorage.removeItem(keyFor(owner));
