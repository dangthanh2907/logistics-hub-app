// Tab "Đơn hàng" của DRIVER.
// ✏️ SỬA so với bản cũ:
//  - dùng useOrders (useFocusEffect) thay cho useEffect + setState => hết lỗi lint, tự tải lại khi quay lại tab
//  - ô tìm kiếm trước đây chỉ là TextInput trang trí, giờ lọc thật theo mã vận đơn / người nhận / địa chỉ...
//  - tab "Đã huỷ" trước đây bấm vào không hiện gì; giờ hiện đơn CANCELLED mà tài xế từng nhận
//  - nhận đơn có trạng thái loading để không bấm 2 lần, lỗi hiển thị trong màn hình thay vì Alert mỗi lần tải
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../../api/axiosClient';
import OrderCard from '../../components/orders/Order_card';
import { useOrders } from '../../hooks/use-orders';
import { matchOrderKeyword } from '../../utils/order';

const OrderDriver = () => {
  const [mainTab, setMainTab] = useState('available'); // 'available' = đơn có sẵn, 'mine' = đơn của tôi
  const [myOrderTab, setMyOrderTab] = useState('working'); // 'working' | 'cancel' | 'finish'
  const [keyword, setKeyword] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [statusWork, setStatusWork] = useState(null); // null = chưa tải xong
  const [turningOn, setTurningOn] = useState(false);

  // OFFLINE (nghỉ ngơi): chỉ làm việc với đơn hiện tại, không xem/nhận đơn mới
  const isOffline = statusWork === 'OFFLINE';

  // tải lại mỗi lần vào tab để đồng bộ khi vừa đổi trạng thái ở trang chủ
  useFocusEffect(
    useCallback(() => {
      axiosClient
        .get('/users/search', { skipGlobalLoading: true })
        .then((res) => setStatusWork(res.data?.statusWork ?? null))
        .catch(() => {});
    }, [])
  );

  const turnOnDuty = async () => {
    if (turningOn) return;
    setTurningOn(true);
    try {
      const res = await axiosClient.put('/drivers/status', null, { params: { online: true }, skipGlobalLoading: true });
      setStatusWork(res.data.statusWork);
      available.reload();
    } catch (err) {
      Alert.alert('Không thể bật trực ca', err.response?.data?.message || 'Vui lòng thử lại!');
    } finally {
      setTurningOn(false);
    }
  };

  const available = useOrders('/orders/available');
  const mine = useOrders('/orders/driver'); // tất cả đơn của tài xế, tự chia theo status bên dưới
  const finished = useOrders('/orders/driver/finish');

  const refreshing = available.refreshing || mine.refreshing || finished.refreshing;
  const onRefresh = () => {
    available.onRefresh();
    mine.onRefresh();
    finished.onRefresh();
  };
  const reloadAll = () => {
    available.reload();
    mine.reload();
    finished.reload();
  };

  const filter = (list) => list.filter((o) => matchOrderKeyword(o, keyword));
  const availableList = filter(available.orders);
  const workingList = filter(mine.orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED'));
  const cancelList = filter(mine.orders.filter((o) => o.status === 'CANCELLED'));
  const finishList = filter(finished.orders);

  // gửi orderId về backend để nhận đơn
  const handleReceiveOrder = async (order) => {
    if (accepting) return;
    if (isOffline) {
      Alert.alert('Đang nghỉ ngơi', 'Bạn cần bật trạng thái làm việc (trực ca) để nhận đơn mới.');
      return;
    }
    setAccepting(true);
    try {
      await axiosClient.put(`/orders/${order.orderId}/assign`);
      Alert.alert('Thành công', `Bạn đã nhận đơn hàng #${order.orderId}!`);
      reloadAll(); // đồng bộ cả 3 danh sách
      setMainTab('mine');
      setMyOrderTab('working');
    } catch (error) {
      Alert.alert('Không thể nhận đơn', error.response?.data?.message || 'Vui lòng kiểm tra lại!');
    } finally {
      setAccepting(false);
    }
  };

  const loading = available.loading || mine.loading || finished.loading;
  const error = mainTab === 'available' ? available.error : mine.error;

  let list = availableList;
  if (mainTab === 'mine') list = myOrderTab === 'working' ? workingList : myOrderTab === 'cancel' ? cancelList : finishList;

  const emptyText = keyword
    ? 'Không tìm thấy đơn phù hợp'
    : mainTab === 'available'
      ? 'Không có đơn hàng nào có sẵn'
      : 'Bạn chưa có đơn hàng nào ở mục này';

  const subFilters = [
    { key: 'working', label: 'Đang làm việc' },
    { key: 'cancel', label: 'Đã huỷ' },
    { key: 'finish', label: 'Đã hoàn thành' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Đơn hàng</Text>
          <Text style={styles.subtitle}>Quản lý và nhận các đơn hàng mới</Text>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
          <Ionicons name="refresh-outline" size={22} color="#075985" />
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={loading || turningOn ? undefined : <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm đơn hàng..."
            placeholderTextColor="#94A3B8"
            value={keyword}
            onChangeText={setKeyword}
          />
          {!!keyword && (
            <TouchableOpacity onPress={() => setKeyword('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.mainTabContainer}>
          <TouchableOpacity style={[styles.mainTab, mainTab === 'available' && styles.mainTabActive]} onPress={() => setMainTab('available')}>
            <Ionicons name="cube-outline" size={18} color={mainTab === 'available' ? '#FFFFFF' : '#64748B'} />
            <Text style={[styles.mainTabText, mainTab === 'available' && styles.mainTabTextActive]}>Tất cả đơn</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.mainTab, mainTab === 'mine' && styles.mainTabActive]} onPress={() => setMainTab('mine')}>
            <Ionicons name="person-outline" size={18} color={mainTab === 'mine' ? '#FFFFFF' : '#64748B'} />
            <Text style={[styles.mainTabText, mainTab === 'mine' && styles.mainTabTextActive]}>Đơn của tôi</Text>
          </TouchableOpacity>
        </View>

        {mainTab === 'mine' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
            {subFilters.map((f) => (
              <TouchableOpacity key={f.key} style={[styles.filter, myOrderTab === f.key && styles.filterActive]} onPress={() => setMyOrderTab(f.key)}>
                <Text style={myOrderTab === f.key ? styles.filterActiveText : styles.filterText}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {mainTab === 'available' && isOffline ? (
          <View style={styles.offlineBox}>
            <Ionicons name="moon-outline" size={40} color="#64748B" />
            <Text style={styles.offlineTitle}>Bạn đang nghỉ ngơi</Text>
            <Text style={styles.offlineText}>
              Hãy bật trạng thái làm việc (trực ca) để xem và nhận đơn hàng mới. Khi nghỉ ngơi, bạn chỉ có thể làm việc với đơn hiện tại.
            </Text>
            <TouchableOpacity style={[styles.offlineButton, turningOn && { opacity: 0.6 }]} onPress={turnOnDuty} disabled={turningOn}>
              {turningOn ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.offlineButtonText}>Bật trực ca</Text>}
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#075985" />
        ) : list.length === 0 ? (
          <Text style={styles.emptyText}>{error || emptyText}</Text>
        ) : (
          list.map((order) => (
            <OrderCard
              key={order.orderId}
              order={order}
              role="DRIVER"
              submit={mainTab === 'available' ? handleReceiveOrder : undefined}
              onChanged={reloadAll}
              onDelivered={() => {
                setMainTab('mine');
                setMyOrderTab('finish');
              }}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

export default OrderDriver;

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: '#F7F9FC',
    paddingTop: 20,

  },


  /* ========================= */
  /* HEADER                     */
  /* ========================= */

  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  title: {
    fontSize: 27,
    fontWeight: '700',
    color: '#0F172A',
  },

  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: '#64748B',
  },

  refreshButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#E0F2FE',
    justifyContent: 'center',
    alignItems: 'center',
  },


  /* ========================= */
  /* CONTENT                    */
  /* ========================= */

  content: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },


  /* ========================= */
  /* SEARCH                     */
  /* ========================= */

  searchBox: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },

  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: '#0F172A',
  },


  /* ========================= */
  /* MAIN TAB                   */
  /* ========================= */

  mainTabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 14,
    padding: 4,
    marginTop: 14,
    marginBottom: 4,
  },

  mainTab: {
    flex: 1,
    height: 44,
    borderRadius: 11,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 7,
  },

  mainTabActive: {
    backgroundColor: '#075985',
  },

  mainTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },

  mainTabTextActive: {
    color: '#FFFFFF',
  },


  /* ========================= */
  /* SUB FILTER                 */
  /* ========================= */

  filterScroll: {
    marginTop: 14,
    marginBottom: 15,
  },

  filter: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },

  filterActive: {
    backgroundColor: '#075985',
    borderColor: '#075985',
  },

  filterText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },

  filterActiveText: {
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
  },


  /* ========================= */
  /* ORDER CARD                 */
  /* ========================= */
  offlineBox: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    marginTop: 24,
    gap: 10,
  },
  offlineTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  offlineText: { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 20 },
  offlineButton: {
    marginTop: 6,
    height: 46,
    minWidth: 160,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#075985',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },

  emptyText: {
    textAlign: 'center',
    color: '#888',
    fontSize: 16,
    fontWeight: '500',
    marginTop: 40,
  },

});