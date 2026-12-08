import type * as GoogleSigninNS from "@react-native-google-signin/google-signin";

// Tip-only: derlemede silinir, Expo Go'da native modülü yüklemez.
type GoogleSigninModule = typeof GoogleSigninNS;
type User = GoogleSigninNS.User;

export const DRIVE_APPDATA_SCOPE =
  "https://www.googleapis.com/auth/drive.appdata";

export class GoogleNotConfiguredError extends Error {
  constructor() {
    super("Google istemci kimliği tanımlı değil.");
    this.name = "GoogleNotConfiguredError";
  }
}

export class GoogleSigninUnavailableError extends Error {
  constructor() {
    super("Google girişi bu sürümde yok (development build gerekir).");
    this.name = "GoogleSigninUnavailableError";
  }
}

export class GoogleSignInCancelledError extends Error {
  constructor() {
    super("Google girişi iptal edildi.");
    this.name = "GoogleSignInCancelledError";
  }
}

// Native modül Expo Go'da yoktur: yalnızca çağrı anında, try/catch içinde yüklenir.
let cachedModule: GoogleSigninModule | null | undefined;

function loadGoogleSignin(): GoogleSigninModule | null {
  if (cachedModule !== undefined) return cachedModule;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require("@react-native-google-signin/google-signin") as GoogleSigninModule;
  } catch {
    cachedModule = null;
  }

  return cachedModule;
}

function getWebClientId(): string | null {
  const value = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function getIosClientId(): string | null {
  const value = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function isGoogleSigninConfigured(): boolean {
  return getWebClientId() !== null;
}

export function isGoogleSigninAvailable(): boolean {
  return loadGoogleSignin() !== null;
}

let isConfigured = false;

export function configure(): void {
  const webClientId = getWebClientId();
  if (!webClientId) throw new GoogleNotConfiguredError();

  const google = loadGoogleSignin();
  if (!google) throw new GoogleSigninUnavailableError();
  if (isConfigured) return;

  const iosClientId = getIosClientId();
  google.GoogleSignin.configure({
    webClientId,
    scopes: [DRIVE_APPDATA_SCOPE],
    ...(iosClientId ? { iosClientId } : {}),
  });
  isConfigured = true;
}

async function readAccessToken(google: GoogleSigninModule): Promise<string> {
  const tokens = await google.GoogleSignin.getTokens();
  if (!tokens.accessToken) {
    throw new GoogleSignInCancelledError();
  }
  return tokens.accessToken;
}

/**
 * Drive erişimi için geçerli bir access token döner.
 * Önce önbellekteki token denenir; süresi dolmuşsa sessiz oturum yenilenir,
 * o da yoksa etkileşimli giriş açılır.
 */
export async function getAccessToken(): Promise<string> {
  configure();
  const google = loadGoogleSignin();
  if (!google) throw new GoogleSigninUnavailableError();

  if (google.GoogleSignin.hasPreviousSignIn()) {
    try {
      return await readAccessToken(google);
    } catch {
      // Token süresi dolmuş olabilir; sessiz yenileme denenir.
    }

    try {
      const silent = await google.GoogleSignin.signInSilently();
      if (silent.type === "success") {
        return await readAccessToken(google);
      }
    } catch {
      // Sessiz yenileme başarısız; etkileşimli girişe düşülür.
    }
  }

  const response = await google.GoogleSignin.signIn();
  if (response.type !== "success") {
    throw new GoogleSignInCancelledError();
  }

  return readAccessToken(google);
}

export async function signOut(): Promise<void> {
  const google = loadGoogleSignin();
  if (!google) return;

  try {
    await google.GoogleSignin.signOut();
  } catch {
    // Zaten çıkış yapılmış olabilir; yutulur.
  }
}

export function getSignedInUser(): User | null {
  const google = loadGoogleSignin();
  if (!google) return null;

  try {
    return google.GoogleSignin.getCurrentUser();
  } catch {
    return null;
  }
}
