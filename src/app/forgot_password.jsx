// ✏️ MỚI: Màn Quên mật khẩu (người dùng CHƯA đăng nhập).
// Vì sao có màn này: trước đây nếu quên mật khẩu thì không có cách nào lấy lại tài khoản.
// Cách hoạt động (2 bước, dùng biến `step` để chuyển qua lại):
//   Bước 1: nhập SĐT + email đã đăng ký -> POST /auth/forgot-password
//           (backend gửi mã 6 chữ số về email, mã có hiệu lực 10 phút).
//   Bước 2: nhập mã + mật khẩu mới       -> POST /auth/reset-password
//           (thành công thì quay về màn đăng nhập).
// Nút "Gửi lại mã" bị khoá 60 giây (đếm ngược) để tránh gửi liên tục.
// Màn này được mở từ nút "Quên mật khẩu?" ở màn đăng nhập,
// số điện thoại đang nhập được truyền sang qua param `phone` để khỏi gõ lại.
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../api/axiosClient';
import FormField from '../components/form/FormField';
import { goBackSafe } from '../utils/navigation';
import { PASSWORD_RULE_TEXT, getApiErrorMessage, isStrongPassword, isValidEmail } from '../utils/validation';

const RESEND_SECONDS = 60; // khớp RESET_RESEND_SECONDS ở AuthService

export default function ForgotPassword() {
  const router = useRouter();
  // ✏️ Lấy param `phone` do màn đăng nhập truyền sang (nếu có)
  const params = useLocalSearchParams();
  // ✏️ step: đang ở bước nào (1 = nhập SĐT/email, 2 = nhập mã + mật khẩu mới)
  const [step, setStep] = useState(1);
  // ✏️ form: gom tất cả ô nhập của 2 bước vào một object; phonenumber được điền sẵn từ param
  const [form, setForm] = useState({
    phonenumber: typeof params.phone === 'string' ? params.phone : '',
    email: '',
    code: '',
    password: '',
    confirm: '',
  });
  // ✏️ loading: đang gọi API (khoá nút để không bấm 2 lần)
  const [loading, setLoading] = useState(false);
  // ✏️ resendIn: số giây còn lại trước khi được bấm "Gửi lại mã" (0 = được bấm)
  const [resendIn, setResendIn] = useState(0);

  // ✏️ Mỗi khi resendIn đổi, đợi 1 giây rồi trừ đi 1 -> tạo hiệu ứng đếm ngược.
  // Hàm return dùng để huỷ timer khi component bị đóng, tránh lỗi rò rỉ bộ nhớ.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  // ✏️ Tạo hàm cập nhật 1 ô trong form theo tên khoá, ví dụ onChangeText={setField('email')}
  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // ✏️ Bước 1 (và nút "Gửi lại mã"): kiểm tra dữ liệu rồi xin backend gửi mã về email
  const sendCode = async () => {
    if (loading) return;
    const phonenumber = form.phonenumber.trim();
    // ✏️ Validate: không được để trống SĐT/email
    if (!phonenumber || !form.email.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập số điện thoại và email đã đăng ký.');
      return;
    }
    // ✏️ Validate: email phải đúng định dạng
    if (!isValidEmail(form.email)) {
      Alert.alert('Email không hợp lệ', 'Vui lòng kiểm tra lại email.');
      return;
    }
    setLoading(true);
    try {
      // ✏️ Gọi API gửi mã. Thành công thì chuyển sang bước 2 và bắt đầu đếm ngược 60s
      const res = await axiosClient.post('/auth/forgot-password', { phonenumber, email: form.email.trim() }, { skipGlobalLoading: true });
      setStep(2);
      setResendIn(RESEND_SECONDS);
      Alert.alert('Đã gửi yêu cầu', res.data?.message || 'Vui lòng kiểm tra email để lấy mã xác nhận.');
    } catch (error) {
      Alert.alert('Không thể gửi mã', getApiErrorMessage(error, 'Vui lòng kiểm tra kết nối và thử lại!'));
    } finally {
      setLoading(false);
    }
  };

  // ✏️ Bước 2: gửi mã + mật khẩu mới lên backend để đặt lại mật khẩu
  const resetPassword = async () => {
    if (loading) return;
    // ✏️ Validate: mã phải đúng 6 chữ số (regex ^\d{6}$)
    if (!/^\d{6}$/.test(form.code.trim())) {
      Alert.alert('Mã không hợp lệ', 'Mã xác nhận gồm 6 chữ số.');
      return;
    }
    // ✏️ Validate: mật khẩu mới phải đủ mạnh (cùng quy tắc với màn đăng ký)
    if (!isStrongPassword(form.password)) {
      Alert.alert('Mật khẩu chưa đủ mạnh', PASSWORD_RULE_TEXT);
      return;
    }
    // ✏️ Validate: ô xác nhận phải trùng mật khẩu mới
    if (form.password !== form.confirm) {
      Alert.alert('Không khớp', 'Mật khẩu xác nhận không khớp.');
      return;
    }
    setLoading(true);
    try {
      // ✏️ Gọi API đặt lại mật khẩu; backend tự kiểm tra mã đúng/sai/hết hạn
      const res = await axiosClient.post('/auth/reset-password', {
        phonenumber: form.phonenumber.trim(),
        code: form.code.trim(),
        newPassword: form.password,
      }, { skipGlobalLoading: true });
      // ✏️ Thành công: bấm "Đăng nhập" thì thay màn hiện tại bằng màn đăng nhập (replace = không quay lại được)
      Alert.alert('Thành công', res.data?.message || 'Đặt lại mật khẩu thành công.', [
        { text: 'Đăng nhập', onPress: () => router.replace('/login') },
      ]);
    } catch (error) {
      Alert.alert('Không thể đặt lại mật khẩu', getApiErrorMessage(error, 'Vui lòng thử lại!'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* ✏️ Thanh tiêu đề: nút Back ở bước 2 quay về bước 1, ở bước 1 thì thoát màn hình */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => (step === 2 ? setStep(1) : goBackSafe(router))}>
          <Ionicons name="arrow-back" size={24} color="#0B1C30" />
        </TouchableOpacity>
        <Text style={styles.title}>Quên mật khẩu</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* ✏️ Chấm tròn báo tiến độ: chấm có số <= step được tô đậm */}
          <View style={styles.steps}>
            {[1, 2].map((n) => (
              <View key={n} style={[styles.stepDot, step >= n && styles.stepDotActive]}>
                <Text style={[styles.stepNumber, step >= n && styles.stepNumberActive]}>{n}</Text>
              </View>
            ))}
          </View>

          {/* ✏️ Hiển thị theo bước: step === 1 -> form xác minh tài khoản, ngược lại -> form đặt mật khẩu mới */}
          {step === 1 ? (
            <>
              <Text style={styles.heading}>Xác minh tài khoản</Text>
              <Text style={styles.desc}>Nhập số điện thoại và email bạn đã dùng khi đăng ký. Chúng tôi sẽ gửi mã xác nhận gồm 6 chữ số tới email đó.</Text>
              <View style={styles.card}>
                <FormField label="Số điện thoại" icon="call-outline" value={form.phonenumber} onChangeText={setField('phonenumber')} keyboardType="phone-pad" placeholder="Số điện thoại đăng nhập" />
                <FormField
                  label="Email đã đăng ký"
                  icon="mail-outline"
                  value={form.email}
                  onChangeText={setField('email')}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="email@congty.vn"
                  style={{ marginBottom: 0 }}
                />
              </View>
              {/* ✏️ Nút gửi mã: khi đang loading thì mờ đi, khoá lại và hiện vòng xoay */}
              <TouchableOpacity style={[styles.button, loading && { opacity: 0.6 }]} onPress={sendCode} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Gửi mã xác nhận</Text>}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.heading}>Đặt mật khẩu mới</Text>
              <Text style={styles.desc}>
                Mã xác nhận đã được gửi tới <Text style={{ fontWeight: '700' }}>{form.email.trim()}</Text> (hiệu lực 10 phút). Kiểm tra cả thư mục Spam nếu không thấy.
              </Text>
              <View style={styles.card}>
                <FormField label="Mã xác nhận" icon="shield-checkmark-outline" value={form.code} onChangeText={setField('code')} keyboardType="number-pad" maxLength={6} placeholder="6 chữ số" />
                <FormField label="Mật khẩu mới" icon="key-outline" secure value={form.password} onChangeText={setField('password')} placeholder="Nhập mật khẩu mới" hint={PASSWORD_RULE_TEXT} />
                <FormField label="Xác nhận mật khẩu" icon="key-outline" secure value={form.confirm} onChangeText={setField('confirm')} placeholder="Nhập lại mật khẩu mới" style={{ marginBottom: 0 }} />
              </View>
              {/* ✏️ Nút đặt lại mật khẩu (gọi resetPassword) */}
              <TouchableOpacity style={[styles.button, loading && { opacity: 0.6 }]} onPress={resetPassword} disabled={loading}>
                {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Đặt lại mật khẩu</Text>}
              </TouchableOpacity>
              {/* ✏️ Nút "Gửi lại mã": bị khoá trong lúc còn đếm ngược (resendIn > 0), hết giờ mới bấm được */}
              <TouchableOpacity style={styles.resend} onPress={sendCode} disabled={resendIn > 0 || loading}>
                <Text style={[styles.resendText, (resendIn > 0 || loading) && { color: '#94A3B8' }]}>
                  {resendIn > 0 ? `Gửi lại mã sau ${resendIn}s` : 'Gửi lại mã'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FF' },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#EFF4FF' },
  back: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0B1C30', marginLeft: 4 },
  content: { padding: 16 },
  steps: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  stepDot: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#E5EEFF', alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { backgroundColor: '#00193C' },
  stepNumber: { fontSize: 13, fontWeight: '700', color: '#747780' },
  stepNumberActive: { color: '#FFFFFF' },
  heading: { fontSize: 20, fontWeight: '700', color: '#0B1C30' },
  desc: { fontSize: 13, color: '#44474F', lineHeight: 19, marginTop: 6, marginBottom: 16 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 20, elevation: 1 },
  button: { height: 50, borderRadius: 12, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  resend: { alignSelf: 'center', padding: 14 },
  resendText: { fontSize: 14, fontWeight: '600', color: '#006591' },
});
