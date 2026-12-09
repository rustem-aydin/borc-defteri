export const DRIVE_FILE_NAME = "kaza-yedek.json";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";
const DRIVE_SCOPE_FIELDS = "files(id,name,modifiedTime)";

export interface DriveFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

export class DriveAuthError extends Error {
  constructor(message = "Google Drive oturumu geçersiz.") {
    super(message);
    this.name = "DriveAuthError";
  }
}

export class DriveError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "DriveError";
    this.status = status;
  }
}

const MAX_BODY_HINT_LENGTH = 200;

/** Google hata gövdesini tek satırlık, kısa bir ipucuna indirger. */
function toBodyHint(text: string): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (!singleLine) return "";
  return ` — ${singleLine.slice(0, MAX_BODY_HINT_LENGTH)}`;
}

async function request(
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    throw new DriveAuthError();
  }
  if (!response.ok) {
    // Gövde yalnız mesaja girer; loglanmaz, token'a dokunulmaz.
    const text = await response.text().catch(() => "");
    throw new DriveError(
      `Drive isteği başarısız oldu (HTTP ${response.status})${toBodyHint(text)}`,
      response.status,
    );
  }

  return response;
}

export async function findBackupFile(token: string): Promise<DriveFile | null> {
  const params = new URLSearchParams({
    spaces: "appDataFolder",
    fields: DRIVE_SCOPE_FIELDS,
    q: `name='${DRIVE_FILE_NAME}' and trashed=false`,
  });

  const response = await request(`${DRIVE_FILES_URL}?${params}`, token);
  const data = (await response.json()) as { files?: DriveFile[] };
  const file = data.files?.find((item) => item.name === DRIVE_FILE_NAME);

  return file ?? null;
}

export async function uploadBackup(
  token: string,
  json: string,
): Promise<DriveFile> {
  const existing = await findBackupFile(token);
  const headers = { "Content-Type": "application/json" };

  if (existing) {
    const params = new URLSearchParams({
      uploadType: "media",
      fields: "id,name,modifiedTime",
    });
    const response = await request(
      `${DRIVE_UPLOAD_URL}/${existing.id}?${params}`,
      token,
      { method: "PATCH", headers, body: json },
    );
    return (await response.json()) as DriveFile;
  }

  const boundary = `borc-defteri-${Date.now()}`;
  const metadata = JSON.stringify({
    name: DRIVE_FILE_NAME,
    parents: ["appDataFolder"],
  });
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    json,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  const params = new URLSearchParams({
    uploadType: "multipart",
    fields: "id,name,modifiedTime",
  });
  const response = await request(`${DRIVE_UPLOAD_URL}?${params}`, token, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });

  return (await response.json()) as DriveFile;
}

export async function downloadBackup(token: string): Promise<string> {
  const file = await findBackupFile(token);
  if (!file) {
    throw new DriveError("Drive'da yedek dosyası bulunamadı.", 404);
  }

  const response = await request(
    `${DRIVE_FILES_URL}/${file.id}?alt=media`,
    token,
  );

  return response.text();
}
