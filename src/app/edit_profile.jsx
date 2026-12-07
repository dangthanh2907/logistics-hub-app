// ✏️ MỚI: Màn Chỉnh sửa thông tin cá nhân, dùng chung cho SENDER và DRIVER (mở từ màn Cá nhân).
// Vì sao có màn này: trước đây app chỉ xem được hồ sơ, không sửa được.
// Cách hoạt động:
//   1. Mở màn -> GET /users/search_sender (sender) hoặc /users/search (driver) để đổ dữ liệu hiện tại vào form.
//   2. Người dùng sửa -> bấm "Lưu thay đổi" -> PUT /users/me gửi họ tên, email, địa chỉ
//      (DRIVER gửi thêm loại xe và biển số).
// Số điện thoại là tên đăng nhập nên chỉ hiển thị, không cho sửa.
// Địa chỉ chọn bằng AddressPicker (tỉnh/xã/chi tiết). Với SENDER, đây là "địa chỉ lấy hàng mặc định",
// sẽ được tự điền vào mục người gửi ở màn Tạo vận đơn.
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../api/axiosClient';
import AddressPicker from '../components/address/AddressPicker';
import FormField from '../components/form/FormField';
import { useAuth } from '../context/AuthContext';
import { EMPTY_ADDRESS, formatAddress, isAddressComplete, parseAddress } from '../utils/address';
import { goBackSafe } from '../utils/navigation';
import { getApiErrorMessage, isValidEmail } from '../utils/validation';

export default function EditProfile() {
  const router = useRouter();
  // ✏️ Lấy vai trò (SENDER/DRIVER) từ AuthContext để quyết định gọi API nào và hiện ô nào
  const { role } = useAuth();
  const isDriver = role === 'DRIVER';

  // ✏️ form: các ô văn bản của hồ sơ (loại xe/biển số chỉ dùng cho DRIVER)
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', vehicleType: '', vehicleNumber: '' });
  // ✏️ address: địa chỉ dạng object tách rời (tỉnh, xã, chi tiết) cho AddressPicker
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  // ✏️ loading: đang tải dữ liệu ban đầu; saving: đang lưu thay đổi
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // ✏️ Khi mở màn: gọi API lấy thông tin hiện tại để điền vào form.
  // `cancelled` dùng để bỏ qua kết quả nếu người dùng đã rời màn hình trước khi API trả về.
  useEffect(() => {
    let cancelled = false;
    axiosClient
      .get(isDriver ? '/users/search' : '/users/search_sender', { skipGlobalLoading: true })
      .then(({ data }) => {
        if (cancelled) return;
        setForm({
          fullName: data?.fullName || '',
          email: data?.email || '',
          phoneNumber: data?.phoneNumber || '',
          vehicleType: data?.vehicleType || '',
          vehicleNumber: data?.vehicleNumber || '',
        });
        // ✏️ Backend lưu địa chỉ là 1 chuỗi, parseAddress tách lại thành tỉnh/xã/chi tiết cho AddressPicker
        setAddress(parseAddress(data?.address));
      })
      .catch((error) => {
        // ✏️ Lỗi 401 (hết phiên) đã được axiosClient xử lý nên không báo thêm
        if (!cancelled && error.response?.status !== 401) {
          Alert.alert('Lỗi tải dữ liệu', getApiErrorMessage(error, 'Không lấy được thông tin cá nhân!'));
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isDriver]);

  // ✏️ Tạo hàm cập nhật 1 ô trong form theo tên khoá, ví dụ onChangeText={setField('email')}
  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // ✏️ addressTouched: true nếu người dùng đã nhập/chọn bất kỳ phần nào của địa chỉ
  const addressTouched = !!(address.province || address.ward || address.addressDetail.trim());

  // ✏️ Bấm "Lưu thay đổi": kiểm tra dữ liệu rồi gọi PUT /users/me
  const save = async () => {
    if (saving) return;
    // ✏️ Validate: họ tên bắt buộc
    if (!form.fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ tên.');
      return;
    }
    // ✏️ Validate: email đúng định dạng (cần để nhận mã khi quên mật khẩu)
    if (!isValidEmail(form.email)) {
      Alert.alert('Email không hợp lệ', 'Vui lòng nhập đúng định dạng email (dùng để nhận mã khi quên mật khẩu).');
      return;
    }
    // cho phép để trống toàn bộ địa chỉ, nhưng đã nhập thì phải đủ tỉnh / xã / chi tiết
    if (addressTouched && !isAddressComplete(address)) {
      Alert.alert('Địa chỉ chưa đầy đủ', 'Vui lòng chọn tỉnh/thành phố, phường/xã và nhập địa chỉ chi tiết.');
      return;
    }

    setSaving(true);
    try {
      // ✏️ Dựng body gửi lên; formatAddress ghép tỉnh/xã/chi tiết lại thành 1 chuỗi, địa chỉ rỗng thì gửi chuỗi rỗng
      const body = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        address: addressTouched ? formatAddress(address) : '',
      };
      // ✏️ Chỉ DRIVER mới gửi thêm loại xe và biển số (biển số viết hoa)
      if (isDriver) {
        body.vehicleType = form.vehicleType.trim();
        body.vehicleNumber = form.vehicleNumber.trim().toUpperCase();
      }
      // ✏️ Gọi API cập nhật hồ sơ; thành công thì báo rồi quay lại màn Cá nhân
      await axiosClient.put('/users/me', body, { skipGlobalLoading: true });
      Alert.alert('Thành công', 'Đã cập nhật thông tin cá nhân.', [{ text: 'OK', onPress: () => goBackSafe(router) }]);
    } catch (error) {
      Alert.alert('Không thể cập nhật', getApiErrorMessage(error, 'Vui lòng thử lại!'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => goBackSafe(router)}>
          <Ionicons name="arrow-back" size={24} color="#0B1C30" />
        </TouchableOpacity>
        <Text style={styles.title}>Chỉnh sửa thông tin</Text>
      </View>

      {/* ✏️ Đang tải dữ liệu thì hiện vòng xoay, tải xong mới hiện form */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#006591" />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* ✏️ Khối thông tin tài khoản: SĐT chỉ xem (editable={false}), họ tên và email sửa được */}
            <Text style={styles.section}>THÔNG TIN TÀI KHOẢN</Text>
            <View style={styles.card}>
              <FormField label="Số điện thoại (tên đăng nhập)" icon="call-outline" value={form.phoneNumber} editable={false} hint="Số điện thoại dùng để đăng nhập nên không thể thay đổi." />
              <FormField label="Họ và tên *" icon="person-outline" value={form.fullName} onChangeText={setField('fullName')} maxLength={50} placeholder="Nguyễn Văn A" />
              <FormField
                label="Email *"
                icon="mail-outline"
                value={form.email}
                onChangeText={setField('email')}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="email@congty.vn"
                hint="Mã xác nhận khi quên mật khẩu sẽ được gửi tới email này."
                style={{ marginBottom: 0 }}
              />
            </View>

            {/* ✏️ Khối phương tiện: chỉ hiện với tài xế */}
            {isDriver && (
              <>
                <Text style={styles.section}>PHƯƠNG TIỆN</Text>
                <View style={styles.card}>
                  <FormField label="Loại xe" icon="bus-outline" value={form.vehicleType} onChangeText={setField('vehicleType')} maxLength={100} placeholder="VD: Hyundai Xcient 2 cầu" />
                  <FormField
                    label="Biển số xe"
                    icon="card-outline"
                    value={form.vehicleNumber}
                    onChangeText={setField('vehicleNumber')}
                    autoCapitalize="characters"
                    maxLength={100}
                    placeholder="VD: 51C-123.45"
                    style={{ marginBottom: 0 }}
                  />
                </View>
              </>
            )}

            {/* ✏️ Khối địa chỉ: sender thấy ghi chú giải thích đây là địa chỉ lấy hàng mặc định.
                AddressPicker trả về object địa chỉ qua onChange -> lưu vào state `address` */}
            <Text style={styles.section}>{isDriver ? 'ĐỊA CHỈ' : 'ĐỊA CHỈ LẤY HÀNG MẶC ĐỊNH'}</Text>
            <View style={styles.card}>
              {!isDriver && <Text style={styles.note}>Địa chỉ này sẽ được tự điền vào mục người gửi khi bạn tạo vận đơn mới.</Text>}
              <AddressPicker value={address} onChange={setAddress} />
              {/* ✏️ Nút "Xoá địa chỉ": chỉ hiện khi đã nhập địa chỉ, bấm để đặt lại về rỗng */}
              {addressTouched && (
                <TouchableOpacity style={styles.clear} onPress={() => setAddress(EMPTY_ADDRESS)}>
                  <Ionicons name="trash-outline" size={15} color="#BA1A1A" />
                  <Text style={styles.clearText}>Xoá địa chỉ</Text>
                </TouchableOpacity>
              )}
            </View>
          </ScrollView>

          {/* ✏️ Thanh dưới cùng chứa nút Lưu (cố định, không cuộn theo form) */}
          <View style={styles.footer}>
            <TouchableOpacity style={[styles.saveButton, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Lưu thay đổi</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FF' },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#EFF4FF' },
  back: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0B1C30', marginLeft: 4 },
  content: { padding: 16, paddingBottom: 32 },
  section: { fontSize: 11, fontWeight: '700', color: '#44474F', letterSpacing: 0.7, marginBottom: 8, marginTop: 8, paddingHorizontal: 4 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 12, elevation: 1 },
  note: { fontSize: 12, color: '#006591', marginBottom: 10 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  clearText: { fontSize: 12, color: '#BA1A1A', fontWeight: '600' },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#EFF4FF', backgroundColor: '#F8F9FF' },
  saveButton: { height: 50, borderRadius: 12, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
