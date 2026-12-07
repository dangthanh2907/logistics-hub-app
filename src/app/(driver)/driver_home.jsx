import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, // ✏️ SỬA: thiếu import, Alert.alert ở dưới gây crash khi API lỗi
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View, // ✏️ SỬA: xóa import `Touchable` (không tồn tại trong react-native)
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import axiosClient from '../../api/axiosClient';
import Order_detail from '../../components/orders/Order_detail';
import { formatRating, getStatusText } from '../../utils/order';
/* ───────────── Tokens ───────────── */
const C = {
  surface: '#f8f9ff',
  onSurface: '#0b1c30',
  onSurfaceVariant: '#44474f',
  primary: '#00193c',
  onPrimary: '#ffffff',
  primaryContainer: '#0f2e5a',
  secondary: '#006591',
  onSecondary: '#ffffff',
  secondaryContainer: '#39b8fd',
  onSecondaryContainer: '#004666',
  inversePrimary: '#adc7fc',
  error: '#ba1a1a',
  onError: '#ffffff',
  onErrorContainer: '#93000a',
  outline: '#747780',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#eff4ff',
  surfaceContainer: '#e5eeff',
  surfaceContainerHigh: '#dce9ff',
  surfaceContainerHighest: '#d3e4fe',
};

const F = {
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  head: 'PlusJakartaSans_600SemiBold',
  headBold: 'PlusJakartaSans_700Bold',
  mono: Platform.select({ ios: 'Menlo', android: 'monospace' }),
};

const T = {
  bodySm: { fontFamily: F.body, fontSize: 12, lineHeight: 16 },
  labelSm: { fontFamily: F.semibold, fontSize: 11, lineHeight: 14 },
  labelMd: { fontFamily: F.medium, fontSize: 12, lineHeight: 16 },
  labelLg: { fontFamily: F.semibold, fontSize: 14, lineHeight: 18 },
  headSm: { fontFamily: F.head, fontSize: 16, lineHeight: 22 },
  headMd: { fontFamily: F.head, fontSize: 20, lineHeight: 26 },
  headLgMobile: { fontFamily: F.head, fontSize: 22, lineHeight: 28 },
};

const SH_TINY = { shadowColor: '#0f2e5a', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 };
const SH_SM = { shadowColor: '#0f2e5a', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 };
const SH_MD = { shadowColor: '#0f2e5a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 };
const SH_BTN = { shadowColor: '#0f2e5a', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 3 };
const SH_NAV = { shadowColor: '#0f2e5a', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -2 }, elevation: 8 };

const HEADER_H = 64;
const NAV_H = 64;
// ✏️ SỬA: đổi tên DriverHome (viết hoa) để hook hợp lệ; bỏ verifyToken/checkingAuth/AsyncStorage (Stack.Protected đã chặn);
// dữ liệu tải bằng useFocusEffect nên mỗi lần quay lại tab Trang chủ là số liệu mới; nút trực ca gọi API thật.
export default function DriverHome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [information, setInformation] = useState({ user: null, thongke: null });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // OFFLINE = nghỉ; AVAILABLE/BUSY = đang trực ca (BUSY = đang chở đơn, backend không cho tắt)
  const statusWork = information.user?.statusWork;
  const isOnline = statusWork === 'AVAILABLE' || statusWork === 'BUSY';
  const isBusy = statusWork === 'BUSY';

  // chuyến đang chạy = đơn đã nhận nhưng chưa giao xong
  const activeOrder = orders.find((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED') || null;
  // ✏️ MỚI: mở chi tiết chuyến ngay tại Trang chủ (trước đây chỉ chuyển sang tab Đơn hàng)
  const [showActive, setShowActive] = useState(false);

  // Animation chấm "ping" (chỉ hiển thị)
  const [ping] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(ping, { toValue: 1, duration: 1000, easing: Easing.out(Easing.ease), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [ping]);
  const pingOpacity = ping.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] });
  const pingScale = ping.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });

  const loadAll = useCallback(async () => {
    // 3 API độc lập, chạy song song; 1 cái lỗi không làm mất dữ liệu của 2 cái còn lại
    const [user, stats, list] = await Promise.allSettled([
      axiosClient.get('/users/search', { skipGlobalLoading: true }),
      axiosClient.get('/drivers/total_tk', { skipGlobalLoading: true }),
      axiosClient.get('/orders/driver', { skipGlobalLoading: true }),
    ]);
    setInformation((prev) => ({
      user: user.status === 'fulfilled' ? user.value.data : prev.user,
      thongke: stats.status === 'fulfilled' ? stats.value.data : prev.thongke,
    }));
    if (list.status === 'fulfilled' && Array.isArray(list.value.data)) setOrders(list.value.data);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const toggleOnline = async () => {
    if (toggling) return;
    if (isBusy) {
      Alert.alert('Đang có chuyến', 'Bạn cần giao xong đơn hiện tại trước khi đổi trạng thái trực ca.');
      return;
    }
    setToggling(true);
    try {
      const res = await axiosClient.put('/drivers/status', null, { params: { online: !isOnline } });
      setInformation((prev) => ({ ...prev, user: { ...prev.user, statusWork: res.data.statusWork } }));
    } catch (error) {
      Alert.alert('Không thể đổi trạng thái', error.response?.data?.message || 'Vui lòng thử lại!');
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color="#006591" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={HEADER_H + insets.top} />}
        contentContainerStyle={{
          paddingTop: HEADER_H + insets.top,
          paddingBottom: NAV_H + insets.bottom + 32,
        }}
      >
        {/* ===== Thông tin tài xế & trạng thái ca ===== */}
        <View style={[s.section, { paddingTop: 4 }]}>
          <View style={[s.card, SH_MD, { gap: 16 }]}>
            <View style={s.rowBetween}>
              <View style={[s.rowCenter, { flex: 1 }]}>
                <View>
                  <Image
                    style={s.avatar}
                    source={{
                      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuApKUAJi7W-2nkcxnuBPlnkh97vCYzvp_URXrGys9lY0-RJ2PnbnUpq2mGy3PEvrK4om1A7dk1W3ELmjoTazOREQLOt4bnZ7tQ7pgpKTb8AVPfLa0f5k6NdBjqjn6OBzA2qoF_6ND6q_TXNU6hppRgQrDjjCuXwuSQxlZ7a-dm-0mJj6FBX1UNPSZ67wV1jXIMXz3OkEtlCowUs_omneK-gg9HEHrrZAULK1EnmeGB1',
                    }}
                  />
                  <View style={s.avatarDot} />
                </View>

                <View style={{ marginLeft: 8, flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={[T.headSm, { color: C.onSurface }]} numberOfLines={1}>
                      {information.user?.fullName}
                    </Text>
                    <View style={s.verifiedBadge}>
                      <MaterialIcons name="verified" size={13} color={C.secondary} />
                      <Text style={[T.labelSm, { color: C.secondary, marginLeft: 2 }]}>ĐÃ XÁC THỰC</Text>
                    </View>
                  </View>
                  <View style={[s.rowCenter, { marginTop: 4, gap: 8, flexWrap: 'wrap' }]}>
                    <View style={s.plate}>
                      <Text style={{ fontFamily: F.mono, fontSize: 12, color: C.primary, letterSpacing: 1, fontWeight: '700' }}>
                        {information.user?.vehicleNumber}
                      </Text>
                    </View>
                    <View style={s.rowCenter}>
                      <MaterialIcons name="local-shipping" size={14} color={C.onSurfaceVariant} />
                      <Text style={[T.bodySm, { color: C.onSurfaceVariant, marginLeft: 4 }]}>
                        Đầu kéo {information.user?.vehicleType}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>

            {/* Trạng thái trực ca (điều khiển bằng prop isOnline) */}
            <View style={s.statusBox}>
              <View style={[s.rowCenter, { paddingLeft: 8, flex: 1 }]}>
                <View style={s.dotWrap}>
                  {isOnline && (
                    <Animated.View
                      style={{
                        position: 'absolute',
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: C.secondary,
                        opacity: pingOpacity,
                        transform: [{ scale: pingScale }],
                      }}
                    />
                  )}
                  <View
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      backgroundColor: isOnline ? C.secondary : C.outline,
                    }}
                  />
                </View>
                <View style={{ marginLeft: 8, flex: 1 }}>
                  <Text style={[T.labelMd, { fontFamily: F.semibold, color: isOnline ? C.primary : C.onSurfaceVariant }]}>
                    {isBusy ? 'ĐANG CHỞ ĐƠN (BẬN)' : isOnline ? 'ĐANG TRỰC CA (SẴN SÀNG)' : 'NGHỈ NGƠI (OFFLINE)'}
                  </Text>
                  <Text style={[T.bodySm, { color: C.onSurfaceVariant }]}>
                    {isBusy ? 'Giao xong đơn hiện tại để nhận chuyến mới' : isOnline ? 'Sẵn sàng nhận đơn mới ở tab Đơn hàng' : 'Bật trực ca để có thể nhận đơn mới'}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={toggleOnline}
                disabled={toggling}
                style={[s.toggle, { backgroundColor: isOnline ? C.primaryContainer : C.surfaceContainerHigh, opacity: toggling ? 0.6 : 1 }]}
              >
                <View
                  style={[
                    s.knob,
                    {
                      transform: [{ translateX: isOnline ? 28 : 0 }],
                      backgroundColor: isOnline ? C.secondaryContainer : C.surfaceContainerLowest,
                    },
                  ]}
                >
                  <MaterialIcons name="bolt" size={16} color={C.primary} />
                </View>
              </Pressable>
            </View>
          </View>
        </View>

        {/* ===== Thống kê ===== */}
        <View style={[s.section, { marginTop: 16 }]}>
          <View style={[s.card, SH_SM, { flexDirection: 'row', gap: 8 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[T.labelSm, { color: C.onSurfaceVariant }]}>Thu nhập tháng này </Text>
              <View style={s.baseline}>
                <Text style={[T.headMd, { color: C.primary }]}>{Number(information.thongke?.totalEarnings ?? 0).toLocaleString('vi-VN')}</Text>{/* ✏️ SỬA: định dạng tiền, tránh hiện trống khi chưa có dữ liệu */}
                <Text style={[T.labelSm, { color: C.onSurfaceVariant, marginLeft: 4 }]}>đ</Text>
              </View>
            </View>

            <View style={{ flex: 1, paddingLeft: 4 }}>
              <Text style={[T.labelSm, { color: C.onSurfaceVariant }]}>Đơn hoàn thành</Text>
              <View style={s.baseline}>
                <Text style={[T.headMd, { color: C.primary }]}>{information.thongke?.completedTrips ?? 0}</Text>
                <Text style={[T.labelSm, { color: C.onSurfaceVariant, marginLeft: 4 }]}>chuyến</Text>
              </View>
            </View>

            <View style={{ flex: 1, paddingLeft: 4 }}>
              <Text style={[T.labelSm, { color: C.onSurfaceVariant }]}>Tổng chuyến</Text>
              <View style={s.baseline}>
                <Text style={[T.headMd, { color: C.primary }]}>{information.thongke?.total_trip ?? 0}</Text>
                <Text style={[T.labelSm, { color: C.onSurfaceVariant, marginLeft: 4 }]}>chuyến</Text>
              </View>
            </View>
          </View>

          {/* ✏️ MỚI: điểm đánh giá trung bình thật từ sender (DriverEarningsDTO.averageRating) */}
          <View style={[s.card, SH_SM, s.rowBetween, { marginTop: 8 }]}>
            <View style={s.rowCenter}>
              <MaterialIcons name="star" size={20} color="#F59E0B" />
              <Text style={[T.labelLg, { color: C.onSurface, marginLeft: 6 }]}>Đánh giá trung bình</Text>
            </View>
            <Text style={[T.labelLg, { color: C.primary }]}>
              {formatRating(information.thongke?.averageRating)}
              <Text style={[T.bodySm, { color: C.onSurfaceVariant }]}>  ({information.thongke?.ratingCount ?? 0} lượt)</Text>
            </Text>
          </View>
        </View>

        {/* ===== Chuyến đang chạy ===== */}
        <View style={[s.section, { marginTop: 16 }]}>
          <Text style={[T.headSm, { color: C.onSurface, marginBottom: 8 }]}>Chuyến đang chạy</Text>
          {activeOrder ? (
            <Pressable style={[s.card, SH_SM, { gap: 10 }]} onPress={() => setShowActive(true)}>
              <View style={s.rowBetween}>
                <Text style={[T.labelLg, { color: C.primary }]}>#{activeOrder.orderId} · {activeOrder.trackingNumber}</Text>
                <Text style={[T.labelSm, { color: C.secondary }]}>{getStatusText(activeOrder.status)}</Text>
              </View>
              <Text style={[T.bodySm, { color: C.onSurfaceVariant }]} numberOfLines={2}>Lấy: {activeOrder.senderAddress}</Text>
              <Text style={[T.bodySm, { color: C.onSurfaceVariant }]} numberOfLines={2}>Giao: {activeOrder.recipientAddress}</Text>
              <Text style={[T.labelMd, { color: C.secondary }]}>Bấm để mở chi tiết và cập nhật tiến trình →</Text>
            </Pressable>
          ) : (
            <View style={[s.card, SH_SM]}>
              <Text style={[T.bodySm, { color: C.onSurfaceVariant }]}>Chưa có chuyến nào. Vào tab Đơn hàng để nhận đơn mới.</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ===== Header cố định ===== */}
      <View style={[s.header, { paddingTop: insets.top, height: HEADER_H + insets.top }]}>
        <View style={s.headerRow}>
          <View style={s.rowCenter}>
            <View style={s.logoBox}>
              <MaterialIcons name="local-shipping" size={22} color={C.secondaryContainer} />
            </View>
            <View style={{ marginLeft: 8 }}>
              <Text style={[T.labelSm, { color: C.secondary, letterSpacing: 1 }]}>LOGISTICS FLEET</Text>
              <Text style={[T.headSm, { color: C.onSurface }]}>Trang Chủ</Text>
            </View>
          </View>
          <View style={s.rowCenter}>

            <Pressable style={s.iconBtn11} onPress={() => { router.push('notification') }}>
              <MaterialIcons name="notifications" size={24} color={C.onSurfaceVariant} />
            </Pressable>

            <Pressable onPress={() => router.push('person')}>
              <View style={s.miniAvatar}>
                <MaterialIcons name="person" size={18} color={C.onPrimary} />
              </View>
            </Pressable>

          </View>
        </View>
      </View>

      <Modal visible={showActive && !!activeOrder} animationType="slide" onRequestClose={() => setShowActive(false)}>
        {activeOrder && (
          <Order_detail
            order={activeOrder}
            role="DRIVER"
            onClose={() => setShowActive(false)}
            onChanged={loadAll}
            onDelivered={() => setShowActive(false)}
          />
        )}
      </Modal>
    </View>
  );

}



/* ───────────── Styles ───────────── */
const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.surface },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  baseline: { flexDirection: 'row', alignItems: 'baseline', marginTop: 4 },

  section: { paddingHorizontal: 16 },
  card: { backgroundColor: C.surfaceContainerLowest, borderRadius: 12, padding: 16 },

  /* chips */
  chipLight: {
    color: C.onSurfaceVariant,
    backgroundColor: C.surfaceContainerLowest,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  chipOnTime: {
    color: C.onErrorContainer,
    fontFamily: F.bold,
    backgroundColor: 'rgba(255,218,214,0.4)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  chipNew: {
    color: C.onSecondaryContainer,
    fontFamily: F.bold,
    backgroundColor: C.secondaryContainer,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  chipDistance: {
    color: C.onSurfaceVariant,
    backgroundColor: C.surfaceContainerLow,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  chipCont: {
    color: C.onSurfaceVariant,
    backgroundColor: C.surfaceContainerLow,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },

  /* header */
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: 'rgba(248,249,255,0.95)',
    ...SH_SM,
  },
  headerRow: {
    height: HEADER_H,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn11: { width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  miniAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },

  /* driver card */
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.surfaceContainerHigh },
  avatarDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: C.secondaryContainer,
    borderWidth: 2,
    borderColor: C.surfaceContainerLowest,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: C.surfaceContainerLow,
  },
  plate: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, backgroundColor: C.surfaceContainerHighest },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: C.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  bellBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: C.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBox: {
    backgroundColor: C.surfaceContainerLow,
    padding: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotWrap: { width: 12, height: 12, alignItems: 'center', justifyContent: 'center' },
  toggle: { width: 64, height: 36, borderRadius: 18, padding: 4, justifyContent: 'center' },
  knob: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...SH_TINY,
  },

  /* active trip */
  accentBeam: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: C.secondaryContainer },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: C.secondaryContainer,
  },
  sealBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surfaceContainerLow,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 8,
  },
  routeBox: {
    backgroundColor: 'rgba(239,244,255,0.7)',
    borderRadius: 12,
    padding: 16,
    paddingLeft: 24,
    gap: 16,
  },
  routeLine: { position: 'absolute', left: 28, top: 28, bottom: 28, width: 2, backgroundColor: C.surfaceContainerHigh },
  routeNode: { flexDirection: 'row', alignItems: 'flex-start', zIndex: 10 },
  nodeCircle: { width: 24, height: 24, borderRadius: 12, marginTop: 2, alignItems: 'center', justifyContent: 'center' },
  movingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: C.surfaceContainerLowest,
    flexShrink: 1,
    ...SH_TINY,
  },
  primaryAction: {
    flex: 1,
    height: 48,
    borderRadius: 8,
    backgroundColor: C.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...SH_BTN,
  },
  callBtn: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: C.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatBtn: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: C.surfaceContainerHigh,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* radar */
  radar: { borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  radarIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: C.secondary,
    marginLeft: 8,
  },

  /* job cards */
  fastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: C.surfaceContainer,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  tag: {
    backgroundColor: C.surfaceContainerLow,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  jobRoute: { backgroundColor: 'rgba(239,244,255,0.6)', borderRadius: 8, padding: 10, gap: 6, marginTop: 4 },
  jobBtn: { flex: 1, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  viewFareBtn: {
    height: 40,
    paddingLeft: 14,
    paddingRight: 8,
    borderRadius: 8,
    backgroundColor: C.secondary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fuelIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: C.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* bottom nav */
  nav: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: 'rgba(248,249,255,0.96)',
    ...SH_NAV,
  },
  navRow: {
    height: NAV_H,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', minWidth: 44 },
  navDot: { width: 6, height: 6, borderRadius: 3, marginTop: 2, backgroundColor: C.secondaryContainer },
});