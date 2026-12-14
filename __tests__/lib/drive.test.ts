import {
  DriveAuthError,
  DriveError,
  downloadBackup,
  findBackupFile,
} from "@/lib/drive";

function jsonResponse(status: number, body: string): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => JSON.parse(body),
    text: async () => body,
  } as unknown as Response;
}

describe("lib/drive", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("403 gövdesini DriveError mesajına kısa ipucu olarak ekler", async () => {
    const googleBody = JSON.stringify({
      error: {
        message:
          "Google Drive API has not been used in project 123 before or it is disabled.",
      },
    });

    globalThis.fetch = jest.fn(async () => jsonResponse(403, googleBody));

    const error = await findBackupFile("token").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DriveError);
    expect(error).not.toBeInstanceOf(DriveAuthError);
    const driveError = error as DriveError;
    expect(driveError.status).toBe(403);
    expect(driveError.message).toContain("HTTP 403");
    expect(driveError.message).toContain("has not been used");
  });

  it("gövdeyi tek satıra indirir ve 200 karaktere kırpar", async () => {
    const longBody = `${"a".repeat(150)}\n\n  ${"b".repeat(300)}`;
    globalThis.fetch = jest.fn(async () => jsonResponse(500, longBody));

    const error = (await downloadBackup("token").catch((e: unknown) => e)) as DriveError;

    expect(error).toBeInstanceOf(DriveError);
    const hint = error.message.split(" — ")[1];
    expect(hint).toHaveLength(200);
    expect(error.message).not.toContain("\n");
  });

  it("401 durumunda DriveAuthError fırlatır ve gövdeyi okumaz", async () => {
    const text = jest.fn(async () => "boom");
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({}),
      text,
    }) as unknown as Response);

    const error = await findBackupFile("token").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DriveAuthError);
    expect(text).not.toHaveBeenCalled();
  });
});
