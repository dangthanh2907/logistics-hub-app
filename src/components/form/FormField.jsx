// ✏️ MỚI: Component ô nhập liệu có nhãn (label), icon, gợi ý (hint) và nút ẩn/hiện mật khẩu.
// - Tại sao có: các form (Chỉnh sửa thông tin, Đổi mật khẩu, Quên mật khẩu) trước đây lặp lại cùng
//   đoạn TextInput + style; gom lại để giao diện đồng nhất và code ngắn hơn.
// - Cách hoạt động: nhận các prop tuỳ chỉnh (label, icon, secure, hint, style); mọi prop còn lại
//   (value, onChangeText, placeholder, keyboardType...) được chuyển thẳng xuống TextInput.
// Ô nhập có nhãn, dùng chung cho các màn Chỉnh sửa thông tin / Đổi mật khẩu / Quên mật khẩu.
// secure = true => ô mật khẩu có nút ẩn/hiện.
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

// ✏️ ...inputProps = "phần còn lại" của các prop, để truyền tiếp cho TextInput mà không cần khai báo từng cái.
export default function FormField({ label, icon, secure = false, hint, style, ...inputProps }) {
  // ✏️ hidden: đang ẩn mật khẩu hay không (mặc định ẩn). Chỉ có tác dụng khi secure = true.
  const [hidden, setHidden] = useState(true);

  return (
    <View style={[styles.wrapper, style]}>
      {/* ✏️ !! đổi giá trị sang true/false để không in nhầm chuỗi rỗng/0 ra màn hình; không có label thì bỏ qua */}
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.inputBox}>
        {!!icon && <Ionicons name={icon} size={20} color="#006591" />}
        {/* ✏️ Mật khẩu: bật secureTextEntry (hiện dấu •) và tắt tự viết hoa; {...inputProps} đặt cuối nên có thể ghi đè */}
        <TextInput
          style={styles.input}
          placeholderTextColor="#94A3B8"
          secureTextEntry={secure && hidden}
          autoCapitalize={secure ? 'none' : inputProps.autoCapitalize}
          {...inputProps}
        />
        {/* ✏️ Nút con mắt chỉ hiện với ô mật khẩu; bấm để đảo trạng thái ẩn/hiện (hitSlop mở rộng vùng chạm cho dễ bấm) */}
        {secure && (
          <TouchableOpacity onPress={() => setHidden((v) => !v)} hitSlop={8}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color="#44474F" />
          </TouchableOpacity>
        )}
      </View>
      {/* ✏️ Dòng gợi ý nhỏ bên dưới (vd: quy tắc mật khẩu), chỉ hiện khi có truyền hint */}
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 8 },
  inputBox: {
    minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14,
    borderWidth: 1, borderColor: '#D9E4F2', borderRadius: 10, backgroundColor: '#FFFFFF',
  },
  input: { flex: 1, fontSize: 14, color: '#0B1C30', paddingVertical: 10 },
  hint: { fontSize: 11, color: '#64748B', marginTop: 6 },
});
