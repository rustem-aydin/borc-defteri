import { withDriveAuthRetry } from "@/components/screens/settings/Backup";
import { DriveError } from "@/lib/drive";

jest.mock("expo-sqlite", () => ({
  useSQLiteContext: jest.fn(),
}));

// Backup.tsx'in UI bağımlılıkları native worklets yükler; yardımcı test için gerekmez.
jest.mock("@/components/ui/toast", () => ({
  useToast: () => ({}),
}));

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

describe("withDriveAuthRetry", () => {
  it("ilk çağrı 403 ise token yenileyip isteği bir kez tekrarlar", async () => {
    const tokenProvider = jest
      .fn<Promise<string>, [{ forceRefresh?: boolean }?]>()
      .mockResolvedValueOnce("old-token")
      .mockResolvedValueOnce("fresh-token");

    const fn = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValueOnce(new DriveError("HTTP 403", 403))
      .mockResolvedValueOnce("ok");

    await expect(withDriveAuthRetry(tokenProvider, fn)).resolves.toBe("ok");

    expect(tokenProvider).toHaveBeenNthCalledWith(1);
    expect(tokenProvider).toHaveBeenNthCalledWith(2, { forceRefresh: true });
    expect(fn).toHaveBeenNthCalledWith(1, "old-token");
    expect(fn).toHaveBeenNthCalledWith(2, "fresh-token");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("yenilemeden sonra da 403 gelirse hatayı fırlatır", async () => {
    const tokenProvider = jest
      .fn<Promise<string>, [{ forceRefresh?: boolean }?]>()
      .mockResolvedValueOnce("old-token")
      .mockResolvedValueOnce("fresh-token");

    const fn = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValue(new DriveError("HTTP 403", 403));

    await expect(withDriveAuthRetry(tokenProvider, fn)).rejects.toMatchObject({
      name: "DriveError",
      status: 403,
    });

    expect(fn).toHaveBeenCalledTimes(2);
    expect(tokenProvider).toHaveBeenCalledTimes(2);
  });

  it("403 dışındaki hatalarda token yenilemez", async () => {
    const tokenProvider = jest
      .fn<Promise<string>, [{ forceRefresh?: boolean }?]>()
      .mockResolvedValue("token");

    const fn = jest
      .fn<Promise<string>, [string]>()
      .mockRejectedValue(new DriveError("HTTP 500", 500));

    await expect(withDriveAuthRetry(tokenProvider, fn)).rejects.toMatchObject({
      status: 500,
    });

    expect(tokenProvider).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
