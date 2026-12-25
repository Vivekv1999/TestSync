import React, {createContext, useCallback, useContext, useState} from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {colors} from '../theme/colors';

export type DialogTone = 'info' | 'success' | 'warning' | 'error';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface DialogOptions {
  title: string;
  message: string;
  tone?: DialogTone;
  buttons?: DialogButton[];
}

interface DialogContextValue {
  showDialog: (options: DialogOptions) => void;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const TONE_META: Record<DialogTone, {label: string; bg: string; fg: string}> = {
  info: {label: 'INFO', bg: colors.primarySoft, fg: colors.primary},
  success: {label: 'SUCCESS', bg: colors.successBg, fg: colors.success},
  warning: {label: 'WARNING', bg: colors.warningBg, fg: colors.warning},
  error: {label: 'ERROR', bg: colors.dangerBg, fg: colors.danger},
};

export const DialogProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [dialog, setDialog] = useState<DialogOptions | null>(null);

  const showDialog = useCallback((options: DialogOptions) => {
    setDialog(options);
  }, []);

  const close = () => setDialog(null);

  const buttons: DialogButton[] = dialog?.buttons?.length
    ? dialog.buttons
    : [{text: 'OK', style: 'default'}];

  const toneMeta = TONE_META[dialog?.tone ?? 'info'];

  return (
    <DialogContext.Provider value={{showDialog}}>
      {children}
      <Modal
        visible={Boolean(dialog)}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={close}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={[styles.tonePill, {backgroundColor: toneMeta.bg}]}>
              <Text style={[styles.toneText, {color: toneMeta.fg}]}>
                {toneMeta.label}
              </Text>
            </View>

            <Text style={styles.title}>{dialog?.title}</Text>
            <Text style={styles.message}>{dialog?.message}</Text>

            <View style={styles.btnRow}>
              {buttons.map((btn, idx) => {
                const isCancel = btn.style === 'cancel';
                const isDestructive = btn.style === 'destructive';
                return (
                  <TouchableOpacity
                    key={`${btn.text}-${idx}`}
                    activeOpacity={0.8}
                    style={[
                      styles.btn,
                      isCancel
                        ? styles.btnCancel
                        : isDestructive
                        ? styles.btnDestructive
                        : styles.btnPrimary,
                    ]}
                    onPress={() => {
                      close();
                      btn.onPress?.();
                    }}>
                    <Text
                      style={[
                        styles.btnText,
                        isCancel
                          ? styles.btnCancelText
                          : isDestructive
                          ? styles.btnDestructiveText
                          : styles.btnPrimaryText,
                      ]}>
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </DialogContext.Provider>
  );
};

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tonePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 10,
  },
  toneText: {fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6},
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  message: {
    color: colors.textMuted,
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 18,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {backgroundColor: colors.primary},
  btnPrimaryText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
  btnCancel: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnCancelText: {color: colors.text, fontSize: 14, fontWeight: '700'},
  btnDestructive: {backgroundColor: colors.danger},
  btnDestructiveText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
});
