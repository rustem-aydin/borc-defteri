import { dayKey, logDateLabel, logTimeLabel } from "@/lib/date";
import { useQuery } from "@tanstack/react-query";
import { useSQLiteContext } from "expo-sqlite";

interface LastPrayerRow {
  tarih: string;
  islem: number;
  vakit_id: string;
}

interface LastPrayerLabels {
  dun: string;
  kilindi: string;
  eklendi: string;
  sonIslem: string;
}

export function useLastPrayerQuery(labels: LastPrayerLabels) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: ["lastPrayer"],
    queryFn: async () => {
      const last = await db.getFirstAsync<LastPrayerRow>(
        // Sıra id'ye göredir: aynı gün kayıtları aynı saniyeye düşse bile
        // sorgu son ekleneni (günün son hareketini) döndürür.
        "SELECT tarih, islem, vakit_id FROM history_logs ORDER BY id DESC LIMIT 1",
      );
      if (!last) return "—";

      const d = new Date(last.tarih);
      const now = new Date();

      const toMidnight = (date: Date) =>
        new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

      const yesterdayTime = toMidnight(
        new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
      );
      const targetTime = toMidnight(d);

      // Bugünkü kayıt gerçek saatini gösterir; geçmiş kayıtların saati o
      // günün başlangıcıdır (00:00), bu yüzden onlarda gün adı/tarih gösterilir.
      const tarihMetni =
        targetTime === yesterdayTime
          ? labels.dun
          : dayKey(d) === dayKey(now)
            ? logTimeLabel(last.tarih, now)
            : logDateLabel(last.tarih);

      const eylem = last.islem < 0 ? labels.kilindi : labels.eklendi;
      return `${labels.sonIslem}: ${tarihMetni} ${last.vakit_id} ${eylem}`;
    },
  });
}
