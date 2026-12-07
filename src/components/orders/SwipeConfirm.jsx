// ✏️ MỚI: thanh trượt xác nhận, tách ra từ Order_detail cũ.
// Cách hoạt động:
// - PanResponder theo dõi ngón tay, kéo nút tròn theo trục X (giới hạn trong [0, maxDrag]).
// - Thả tay khi đã kéo >= 70% => chạy onConfirm (gọi API), xong thì nút tự trượt về đầu.
// - Animated.Value, PanResponder và các giá trị đổi liên tục nằm trong 1 object tạo 1 lần bằng useState(() => ...),
//   thay cho useRef(...).current vì React Compiler không cho đọc ref.current lúc render (lỗi lint react-hooks/refs).
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';

const THUMB_SIZE = 48;
const PADDING = 4;

export default function SwipeConfirm({ title, onConfirm }) {
  const [busy, setBusy] = useState(false);
  // "controller" tạo 1 lần: gom Animated.Value, PanResponder và các giá trị đổi liên tục (maxDrag, onConfirm, busy)
  // vào cùng 1 object ổn định, nên handler cử chỉ luôn đọc giá trị mới nhất mà không phải tạo lại PanResponder.
  const [ctrl] = useState(() => {
    const c = {
      pan: new Animated.Value(0),
      maxDrag: 0,
      busy: false,
      onConfirm: null,
      setBusy: null,
      // component chỉ gọi các method này, không gán trực tiếp vào object (React Compiler cấm sửa giá trị của useState)
      configure(onConfirmFn, setBusyFn) {
        c.onConfirm = onConfirmFn;
        c.setBusy = setBusyFn;
      },
      setMaxDrag(width) {
        c.maxDrag = Math.max(0, width - THUMB_SIZE - PADDING * 2);
      },
    };
    c.responder = PanResponder.create({
      onStartShouldSetPanResponder: () => !c.busy,
      onMoveShouldSetPanResponder: () => !c.busy,
      onPanResponderMove: (_, gesture) => {
        c.pan.setValue(Math.max(0, Math.min(gesture.dx, c.maxDrag)));
      },
      onPanResponderRelease: (_, gesture) => {
        if (c.maxDrag > 0 && gesture.dx >= c.maxDrag * 0.7) {
          c.busy = true;
          c.setBusy?.(true);
          Animated.timing(c.pan, { toValue: c.maxDrag, duration: 100, useNativeDriver: true }).start(async () => {
            try {
              await c.onConfirm?.();
            } finally {
              c.busy = false;
              c.setBusy?.(false);
              Animated.spring(c.pan, { toValue: 0, useNativeDriver: true }).start();
            }
          });
        } else {
          Animated.spring(c.pan, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    });
    return c;
  });

  useEffect(() => {
    ctrl.configure(onConfirm, setBusy);
  }, [ctrl, onConfirm]);

  const { pan, responder: panResponder } = ctrl;

  return (
    <View
      style={styles.slider}
      onLayout={(e) => ctrl.setMaxDrag(e.nativeEvent.layout.width)}
    >
      <Text style={styles.text}>{busy ? 'Đang cập nhật...' : title}</Text>
      <Animated.View {...panResponder.panHandlers} style={[styles.thumb, { transform: [{ translateX: pan }] }]}>
        <Ionicons name="arrow-forward" size={23} color="#FFFFFF" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  slider: {
    height: THUMB_SIZE + PADDING * 2,
    borderRadius: (THUMB_SIZE + PADDING * 2) / 2,
    backgroundColor: '#DCE9FF',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  text: { fontSize: 13, fontWeight: '600', color: '#00193C', paddingLeft: THUMB_SIZE },
  thumb: {
    position: 'absolute',
    left: PADDING,
    top: PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: '#00193C',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
});
