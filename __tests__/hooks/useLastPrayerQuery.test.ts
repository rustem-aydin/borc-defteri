import { useLastPrayerQuery } from "@/hooks/useLastPrayerQuery";
import { toLogTimestamp } from "@/lib/date";
import { i18n } from "@/lib/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react-native";
import React from "react";

const mockDb = {
  getFirstAsync: jest.fn(),
};

jest.mock("expo-sqlite", () => ({
  useSQLiteContext: () => mockDb,
}));

const labels = {
  dun: "Dün",
  kilindi: "kılındı",
  eklendi: "eklendi",
  sonIslem: "Son işlem",
};

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  return { wrapper };
};

async function runQuery() {
  const { wrapper } = createWrapper();
  const { result } = await renderHook(() => useLastPrayerQuery(labels), {
    wrapper,
  });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return result.current.data;
}

describe("useLastPrayerQuery", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("orders by id so the afternoon tap wins, not the row inserted first", async () => {
    mockDb.getFirstAsync.mockResolvedValue(null);

    await runQuery();

    const [sql] = mockDb.getFirstAsync.mock.calls[0];
    // Aynı gün iki kayıt aynı ISO değerine düşebilir: tarih sırası yetersiz.
    expect(sql).toContain("ORDER BY id DESC");
    expect(sql).toContain("LIMIT 1");
  });

  it("shows the real clock time for a record made today", async () => {
    const now = new Date();
    const stamp = new Date(now.getTime() - 60_000).toISOString();
    mockDb.getFirstAsync.mockResolvedValue({
      tarih: stamp,
      islem: -1,
      vakit_id: "sabah",
    });

    const text = await runQuery();

    expect(text).toContain("Son işlem");
    expect(text).toContain("sabah");
    expect(text).toContain("kılındı");
    expect(text).toMatch(/\d{2}[:.]\d{2}/);
  });

  it("shows only 'Dün' for yesterday's record instead of its midnight stamp", async () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    mockDb.getFirstAsync.mockResolvedValue({
      tarih: toLogTimestamp(d),
      islem: 1,
      vakit_id: "ogle",
    });

    const text = await runQuery();

    expect(text).toContain("Dün");
    expect(text).not.toMatch(/\d{2}[:.]\d{2}/);
    expect(text).toContain("eklendi");
  });

  it("shows a calendar date (no clock) for an older record", async () => {
    mockDb.getFirstAsync.mockResolvedValue({
      tarih: toLogTimestamp(new Date(2020, 0, 5, 23, 30)),
      islem: -1,
      vakit_id: "yatsi",
    });

    const text = await runQuery();

    const months = i18n.t("home.months") as string[];
    expect(text).toContain(`5 ${months[0]}`);
    expect(text).not.toMatch(/\d{2}[:.]\d{2}/);
  });

  it("returns a dash when there is no history at all", async () => {
    mockDb.getFirstAsync.mockResolvedValue(null);

    await expect(runQuery()).resolves.toBe("—");
  });
});
