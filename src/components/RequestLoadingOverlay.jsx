import { useSyncExternalStore } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import { isRequestPending, subscribeToRequests } from '../api/requestActivity';

export default function RequestLoadingOverlay() {
  const visible = useSyncExternalStore(subscribeToRequests, isRequestPending, () => false);
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <ActivityIndicator size="large" color="#ffffff" accessibilityRole="progressbar" accessibilityLabel="Đang tải" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
});
