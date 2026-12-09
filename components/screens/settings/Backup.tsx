import { useToast } from "@/components/ui/toast";
import { makeStyles } from "@/hooks/make-styles";
import { buildBackup, parseBackup, restoreBackup } from "@/lib/backup";
import { DriveError, downloadBackup, uploadBackup } from "@/lib/drive";
import {
  GoogleNotConfiguredError,
  GoogleSignInCancelledError,
  GoogleSigninUnavailableError,
  getAccessToken,
  getSignedInUser,
  isGoogleSigninAvailable,
  isGoogleSigninConfigured,
  signOut,
} from "@/lib/googleAuth";
import { i18n } from "@/lib/i18n";
import { useTheme } from "@/lib/ThemeContext";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useQueryClient } from "@tanstack/react-query";
import { useSQLiteContext } from "expo-sqlite";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";

const LAST_BACKUP_KEY = "@last_backup_at";

type BusyKind = "connect" | "backup" | "restore" | "signout" | null;

export type DriveTokenProvider = (options?: {
  forceRefresh?: boolean;
}) => Promise<string>;

/**
 * Drive çağrısını çalıştırır; 403 alınırsa token'ı bir kez zorla yeniler ve
 * isteği tekrar dener. İlk kurulumda consent tamamlanmadan alınan token
 * Drive'da 403 dönebiliyor; ikinci 403 olduğu gibi çağırana gider.
 */
export async function withDriveAuthRetry<T>(
  tokenProvider: DriveTokenProvider,
  fn: (token: string) => Promise<T>,
): Promise<T> {
  const token = await tokenProvider();

  try {
    return await fn(token);
  } catch (error) {
    if (!(error instanceof DriveError) || error.status !== 403) {
      throw error;
    }

    const refreshed = await tokenProvider({ forceRefresh: true });
    return fn(refreshed);
  }
}

function readSignedInAccount(
  available: boolean,
  configured: boolean,
): string | null {
  if (!available || !configured) return null;
  const user = getSignedInUser();
  return user?.user.email ?? user?.user.name ?? null;
}

function describeError(error: unknown): string {
  if (error instanceof GoogleNotConfiguredError) {
    return i18n.t("settings.backup.notConfiguredSubtitle");
  }
  if (error instanceof GoogleSigninUnavailableError) {
    return i18n.t("settings.backup.unavailableSubtitle");
  }
  if (error instanceof GoogleSignInCancelledError) {
    return i18n.t("settings.backup.cancelled");
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return i18n.t("settings.backup.genericError");
}

export function Backup() {
  const styles = useStyles();
  const { colors: C } = useTheme();
  const {
    success: toastSuccess,
    info: toastInfo,
    error: toastError,
  } = useToast();
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  // Native modül varlığı ve env yapılandırması senkron okunabilir; effect'e gerek yok.
  const [available] = useState(() => isGoogleSigninAvailable());
  const [configured] = useState(() => isGoogleSigninConfigured());
  const [account, setAccount] = useState<string | null>(() =>
    readSignedInAccount(available, configured),
  );
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyKind>(null);

  const refreshAccount = useCallback(() => {
    setAccount(readSignedInAccount(available, configured));
  }, [available, configured]);

  useEffect(() => {
    AsyncStorage.getItem(LAST_BACKUP_KEY)
      .then(setLastBackupAt)
      .catch(() => setLastBackupAt(null));
  }, []);

  const handleConnect = useCallback(async () => {
    if (busy) return;
    setBusy("connect");
    try {
      await getAccessToken();
      refreshAccount();
      toastSuccess(i18n.t("settings.backup.connectSuccess"));
    } catch (error) {
      if (error instanceof GoogleSignInCancelledError) {
        toastInfo(i18n.t("settings.backup.cancelled"));
      } else {
        toastError(i18n.t("settings.backup.connectFailed"), describeError(error));
      }
    } finally {
      setBusy(null);
    }
  }, [busy, refreshAccount, toastSuccess, toastInfo, toastError]);

  const handleBackup = useCallback(async () => {
    if (busy) return;
    setBusy("backup");
    try {
      const payload = await buildBackup(db);
      await withDriveAuthRetry(getAccessToken, (token) =>
        uploadBackup(token, JSON.stringify(payload)),
      );
      const stamp = new Date().toISOString();
      await AsyncStorage.setItem(LAST_BACKUP_KEY, stamp);
      setLastBackupAt(stamp);
      refreshAccount();
      toastSuccess(
        i18n.t("settings.backup.backupSuccess"),
        i18n.t("settings.backup.backupSuccessDetail", {
          prayers: payload.prayers.length,
          history: payload.history.length,
        }),
      );
    } catch (error) {
      toastError(i18n.t("settings.backup.backupFailed"), describeError(error));
    } finally {
      setBusy(null);
    }
  }, [busy, db, refreshAccount, toastSuccess, toastError]);

  const runRestore = useCallback(async () => {
    setBusy("restore");
    try {
      const json = await withDriveAuthRetry(getAccessToken, downloadBackup);
      const payload = parseBackup(json);
      const result = await restoreBackup(db, payload);
      await queryClient.invalidateQueries();
      toastSuccess(
        i18n.t("settings.backup.restoreSuccess"),
        i18n.t("settings.backup.restoreSuccessDetail", {
          prayers: result.prayers,
          history: result.history,
        }),
      );
    } catch (error) {
      toastError(
        i18n.t("settings.backup.restoreFailed"),
        describeError(error),
      );
    } finally {
      setBusy(null);
    }
  }, [db, queryClient, toastSuccess, toastError]);

  const handleRestore = useCallback(() => {
    if (busy) return;
    Alert.alert(
      i18n.t("settings.backup.restoreTitle"),
      i18n.t("settings.backup.restoreConfirm"),
      [
        {
          text: i18n.t("settings.backup.cancel"),
          style: "cancel",
        },
        {
          text: i18n.t("settings.backup.restoreAction"),
          style: "destructive",
          onPress: () => {
            void runRestore();
          },
        },
      ],
    );
  }, [busy, runRestore]);

  const handleSignOut = useCallback(async () => {
    if (busy) return;
    setBusy("signout");
    try {
      await signOut();
      setAccount(null);
      toastInfo(i18n.t("settings.backup.signedOut"));
    } catch (error) {
      toastError(i18n.t("settings.backup.genericError"), describeError(error));
    } finally {
      setBusy(null);
    }
  }, [busy, toastInfo, toastError]);

  const lastBackupLabel = useMemo(() => {
    if (!lastBackupAt) return null;
    return new Date(lastBackupAt).toLocaleString();
  }, [lastBackupAt]);

  const disabled = busy !== null;

  return (
    <View style={styles.container}>
      <View style={styles.sectionHeader}>
        <MaterialIcons name="cloud" size={22} color={C.primary} />
        <Text style={styles.sectionTitle}>
          {i18n.t("settings.backup.title")}
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.statusRow}>
          <View style={[styles.iconWrap, { backgroundColor: C.secondaryContainer }]}>
            <MaterialIcons
              name={account ? "cloud-done" : "cloud-off"}
              size={20}
              color={C.onSecondaryContainer}
            />
          </View>
          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>
              {!available
                ? i18n.t("settings.backup.unavailableTitle")
                : !configured
                  ? i18n.t("settings.backup.notConfiguredTitle")
                  : account
                    ? i18n.t("settings.backup.signedInTitle")
                    : i18n.t("settings.backup.signedOutTitle")}
            </Text>
            <Text style={styles.statusSubtitle}>
              {!available
                ? i18n.t("settings.backup.unavailableSubtitle")
                : !configured
                  ? i18n.t("settings.backup.notConfiguredSubtitle")
                  : account ?? i18n.t("settings.backup.signedOutSubtitle")}
            </Text>
          </View>
        </View>

        {available && configured ? (
          <View style={styles.actions}>
            {!account ? (
              <Pressable
                accessibilityRole="button"
                disabled={disabled}
                onPress={handleConnect}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.btnPressed,
                  disabled && styles.btnDisabled,
                ]}
              >
                <MaterialIcons name="login" size={18} color={C.onPrimary} />
                <Text style={styles.primaryBtnLabel}>
                  {busy === "connect"
                    ? i18n.t("settings.backup.connecting")
                    : i18n.t("settings.backup.connect")}
                </Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={handleBackup}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.btnPressed,
                    disabled && styles.btnDisabled,
                  ]}
                >
                  <MaterialIcons name="cloud-upload" size={18} color={C.onPrimary} />
                  <Text style={styles.primaryBtnLabel}>
                    {busy === "backup"
                      ? i18n.t("settings.backup.backingUp")
                      : i18n.t("settings.backup.backupNow")}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={handleRestore}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.btnPressed,
                    disabled && styles.btnDisabled,
                  ]}
                >
                  <MaterialIcons
                    name="cloud-download"
                    size={18}
                    color={C.onSecondaryContainer}
                  />
                  <Text style={styles.secondaryBtnLabel}>
                    {busy === "restore"
                      ? i18n.t("settings.backup.restoring")
                      : i18n.t("settings.backup.restore")}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={handleSignOut}
                  style={({ pressed }) => [
                    styles.textBtn,
                    pressed && styles.btnPressed,
                    disabled && styles.btnDisabled,
                  ]}
                >
                  <Text style={styles.textBtnLabel}>
                    {i18n.t("settings.backup.disconnect")}
                  </Text>
                </Pressable>
              </>
            )}
            {lastBackupLabel ? (
              <Text style={styles.lastBackup}>
                {i18n.t("settings.backup.lastBackup", { date: lastBackupLabel })}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((C) => ({
  container: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
    marginLeft: 4,
  },
  sectionTitle: {
    fontFamily: "Manrope_700Bold",
    fontSize: 20,
    color: C.onSurface,
  },
  card: {
    backgroundColor: C.surfaceContainerLowest,
    borderRadius: 16,
    overflow: "hidden",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  statusText: {
    flex: 1,
  },
  statusTitle: {
    fontFamily: "Manrope_700Bold",
    fontSize: 15,
    color: C.onSurface,
  },
  statusSubtitle: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 13,
    color: C.onSurfaceVariant,
    marginTop: 2,
  },
  actions: {
    gap: 12,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: C.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryBtnLabel: {
    fontFamily: "Manrope_700Bold",
    fontSize: 15,
    color: C.onPrimary,
  },
  secondaryBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: C.secondaryContainer,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnLabel: {
    fontFamily: "Manrope_700Bold",
    fontSize: 15,
    color: C.onSecondaryContainer,
  },
  textBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
  },
  textBtnLabel: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 14,
    color: C.error,
  },
  lastBackup: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 12,
    color: C.onSurfaceVariant,
    textAlign: "center",
  },
  btnPressed: {
    opacity: 0.85,
  },
  btnDisabled: {
    opacity: 0.5,
  },
}));
