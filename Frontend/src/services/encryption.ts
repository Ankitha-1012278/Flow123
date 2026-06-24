const rawKeyString = import.meta.env.VITE_ENCRYPTION_KEY || 'super-secret-aes-key-for-payloads-2026!';

// Cache for the cryptographic key to avoid deriving it on every operation
let cachedKey: CryptoKey | null = null;

async function getCryptoKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  
  const encoder = new TextEncoder();
  const keyData = encoder.encode(rawKeyString);
  const hash = await crypto.subtle.digest('SHA-256', keyData);
  
  cachedKey = await crypto.subtle.importKey(
    'raw',
    hash,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
  
  return cachedKey;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

export const encryptPayload = async (data: any): Promise<string> => {
  if (!data) return '';
  try {
    const jsonString = JSON.stringify(data);
    const key = await getCryptoKey();
    const iv = crypto.getRandomValues(new Uint8Array(12)); // 12-byte IV for GCM
    
    const encoder = new TextEncoder();
    const encodedData = encoder.encode(jsonString);
    
    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv as any
      },
      key,
      encodedData as any
    );

    const ivHex = bytesToHex(iv);
    // Convert ArrayBuffer to Base64
    const cipherText = btoa(String.fromCharCode(...new Uint8Array(encrypted)));
    return ivHex + ':' + cipherText;
  } catch (err) {
    console.error('Encryption failed:', err);
    return '';
  }
};

export const decryptPayload = async (encryptedString: string): Promise<any> => {
  if (!encryptedString || typeof encryptedString !== 'string') return null;
  try {
    const parts = encryptedString.split(':');
    if (parts.length !== 2) return null;
    
    const iv = hexToBytes(parts[0]);
    const cipherTextBytes = new Uint8Array(
      atob(parts[1])
        .split('')
        .map(char => char.charCodeAt(0))
    );
    
    const key = await getCryptoKey();
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv as any
      },
      key,
      cipherTextBytes as any
    );
    
    const decoder = new TextDecoder();
    const jsonString = decoder.decode(decrypted);
    if (!jsonString) return null;
    
    return JSON.parse(jsonString);
  } catch (err) {
    console.error('Decryption failed:', err);
    return null;
  }
};
