// ✏️ MỚI: Màn Đổi mật khẩu cho người dùng ĐÃ đăng nhập, dùng chung SENDER và DRIVER.
// Vì sao có màn này: để chủ động đổi mật khẩu mà không cần qua luồng "Quên mật khẩu".
// Cách hoạt động: nhập mật khẩu hiện tại + mật khẩu mới + xác nhận -> kiểm tra ở app
// -> PUT /users/me/password. Backend kiểm tra lại mật khẩu cũ có đúng không.
// Thành công thì báo và quay về màn Cá nhân.
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../api/axiosClient';
import FormField from '../components/form/FormField';
import { goBackSafe } from '../utils/navigation';
import { PASSWORD_RULE_TEXT, getApiErrorMessage, isStrongPassword } from '../utils/validation';

export default function ChangePassword() {
  const router = useRouter();
  // ✏️ form: 3 ô nhập (current = mật khẩu hiện tại, next = mật khẩu mới, confirm = nhập lại mật khẩu mới)
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  // ✏️ saving: đang gọi API (khoá nút để không bấm 2 lần)
  const [saving, setSaving] = useState(false);

  // ✏️ Tạo hàm cập nhật 1 ô trong form theo tên khoá, ví dụ onChangeText={setField('next')}
  const setField = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // ✏️ Bấm "Cập nhật mật khẩu": validate từng bước, đạt hết mới gọi API
  const submit = async () => {
    if (saving) return;
    // ✏️ Validate 1: không được bỏ trống ô nào
    if (!form.current || !form.next || !form.confirm) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ các ô mật khẩu.');
      return;
    }
    // ✏️ Validate 2: mật khẩu mới phải đủ mạnh (cùng quy tắc với màn đăng ký)
    if (!isStrongPassword(form.next)) {
      Alert.alert('Mật khẩu chưa đủ mạnh', PASSWORD_RULE_TEXT);
      return;
    }
    // ✏️ Validate 3: ô xác nhận phải trùng mật khẩu mới
    if (form.next !== form.confirm) {
      Alert.alert('Không khớp', 'Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    // ✏️ Validate 4: mật khẩu mới không được giống mật khẩu cũ
    if (form.next === form.current) {
      Alert.alert('Không hợp lệ', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
      return;
    }

    setSaving(true);
    try {
      // ✏️ Gọi API đổi mật khẩu; backend trả lỗi nếu mật khẩu hiện tại sai (hiện qua getApiErrorMessage)
      await axiosClient.put('/users/me/password', { currentPassword: form.current, newPassword: form.next }, { skipGlobalLoading: true });
      Alert.alert('Thành công', 'Đổi mật khẩu thành công.', [{ text: 'OK', onPress: () => goBackSafe(router) }]);
    } catch (error) {
      Alert.alert('Không thể đổi mật khẩu', getApiErrorMessage(error, 'Vui lòng thử lại!'));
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
        <Text style={styles.title}>Đổi mật khẩu</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* ✏️ 3 ô nhập mật khẩu (secure = ẩn ký tự); ô mới có gợi ý quy tắc mật khẩu */}
          <View style={styles.card}>
            <FormField label="Mật khẩu hiện tại" icon="lock-closed-outline" secure value={form.current} onChangeText={setField('current')} placeholder="Nhập mật khẩu hiện tại" />
            <FormField label="Mật khẩu mới" icon="key-outline" secure value={form.next} onChangeText={setField('next')} placeholder="Nhập mật khẩu mới" hint={PASSWORD_RULE_TEXT} />
            <FormField
              label="Xác nhận mật khẩu mới"
              icon="key-outline"
              secure
              value={form.confirm}
              onChangeText={setField('confirm')}
              placeholder="Nhập lại mật khẩu mới"
              style={{ marginBottom: 0 }}
            />
          </View>

          {/* ✏️ Nút gửi: đang lưu thì mờ đi, khoá lại và hiện vòng xoay */}
          <TouchableOpacity style={[styles.button, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Cập nhật mật khẩu</Text>}
          </TouchableOpacity>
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 20, elevation: 1 },
  button: { height: 50, borderRadius: 12, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
