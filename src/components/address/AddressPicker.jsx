// ✏️ SỬA LẠI: chọn địa chỉ Tỉnh/TP -> Phường/Xã -> địa chỉ chi tiết.
// Dạng "controlled": cha giữ giá trị trong state và truyền vào
//   value    = { province: string, ward: string, addressDetail: string }
//   onChange = (value) => void   (luôn trả đủ 3 field, không còn undefined/null như bản cũ)
// Tỉnh/phường đang chọn được suy ra (derive) từ tên trong `value` + danh sách tải về,
// nên không cần useEffect + setState để "đồng bộ" địa chỉ ban đầu (nguyên nhân lỗi lint + địa chỉ mặc định không hiện).
// Dropdown nằm trong luồng layout (không position absolute / top cố định) nên không đè lên ô khác.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { trackRequest } from '../../api/requestActivity';

const API = 'https://provinces.open-api.vn/api/v2';

export default function AddressPicker({ value, onChange }) {
  const province = value?.province || '';
  const ward = value?.ward || '';
  const addressDetail = value?.addressDetail || '';

  const [provinces, setProvinces] = useState([]);
  const [wardState, setWardState] = useState({ code: null, list: [] }); // danh sách xã kèm mã tỉnh nó thuộc về
  const [open, setOpen] = useState(null); // null | 'province' | 'ward'

  useEffect(() => {
    let cancelled = false;
    trackRequest(() => fetch(`${API}/p/`).then((res) => res.json()))
      .then((data) => !cancelled && setProvinces(Array.isArray(data) ? data : []))
      .catch((error) => console.log('Lỗi tải tỉnh/thành phố:', error));
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedProvince = provinces.find((p) => p.name === province) || null;
  const provinceCode = selectedProvince?.code ?? null;

  useEffect(() => {
    if (provinceCode === null) return;
    let cancelled = false;
    trackRequest(() => fetch(`${API}/w/?province=${provinceCode}`).then((res) => res.json()))
      .then((data) => !cancelled && setWardState({ code: provinceCode, list: Array.isArray(data) ? data : [] }))
      .catch((error) => console.log('Lỗi tải phường xã:', error));
    return () => {
      cancelled = true;
    };
  }, [provinceCode]);

  // chỉ dùng danh sách xã nếu nó đúng của tỉnh đang chọn (tránh hiện xã của tỉnh cũ trong lúc tải)
  const wards = wardState.code === provinceCode ? wardState.list : [];

  const emit = (patch) => onChange?.({ province, ward, addressDetail, ...patch });

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.selectBox} onPress={() => setOpen(open === 'province' ? null : 'province')}>
        <Text style={[styles.selectText, !province && styles.placeholder]}>{province || 'Chọn tỉnh/thành phố...'}</Text>
        <Text>⌄</Text>
      </TouchableOpacity>

      {open === 'province' && (
        <View style={styles.dropdown}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {provinces.length === 0 && <Text style={styles.empty}>Đang tải danh sách...</Text>}
            {provinces.map((p) => (
              <TouchableOpacity
                key={p.code}
                style={styles.item}
                onPress={() => {
                  // đổi tỉnh thì phải bỏ phường/xã cũ
                  emit({ province: p.name, ward: p.name === province ? ward : '' });
                  setOpen('ward');
                }}
              >
                <Text style={styles.itemText}>{p.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <TouchableOpacity
        style={[styles.selectBox, !province && styles.disabled]}
        disabled={!province}
        onPress={() => setOpen(open === 'ward' ? null : 'ward')}
      >
        <Text style={[styles.selectText, !ward && styles.placeholder]}>
          {ward || (province ? 'Chọn phường/xã...' : 'Chọn tỉnh/thành phố trước')}
        </Text>
        <Text>⌄</Text>
      </TouchableOpacity>

      {open === 'ward' && (
        <View style={styles.dropdown}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {wards.length === 0 && <Text style={styles.empty}>Đang tải danh sách...</Text>}
            {wards.map((w) => (
              <TouchableOpacity
                key={w.code}
                style={styles.item}
                onPress={() => {
                  emit({ ward: w.name });
                  setOpen(null);
                }}
              >
                <Text style={styles.itemText}>{w.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      <View style={styles.detailAddressContainer}>
        <Text style={styles.detailAddressLabel}>Địa chỉ chi tiết</Text>
        <TextInput
          style={styles.detailAddressInput}
          value={addressDetail}
          placeholder="Nhập số nhà, tên đường, khu công nghiệp..."
          placeholderTextColor="#9299A6"
          multiline
          textAlignVertical="top"
          onChangeText={(text) => emit({ addressDetail: text })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 4 },
  selectBox: {
    height: 50, paddingHorizontal: 14, marginBottom: 10, borderWidth: 1, borderColor: '#D9E4F2', borderRadius: 10,
    backgroundColor: '#FFFFFF', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  disabled: { opacity: 0.55 },
  selectText: { flex: 1, fontSize: 14, color: '#334155' },
  placeholder: { color: '#9299A6' },
  dropdown: {
    maxHeight: 240, marginTop: -4, marginBottom: 10, borderWidth: 1, borderColor: '#D9E4F2', borderRadius: 10,
    backgroundColor: '#FFFFFF', overflow: 'hidden',
  },
  item: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  itemText: { fontSize: 14, color: '#334155' },
  empty: { padding: 14, color: '#747780', fontSize: 13 },
  detailAddressContainer: { marginTop: 4, marginBottom: 12 },
  detailAddressLabel: { fontSize: 13, fontWeight: '700', marginBottom: 8, color: '#334155' },
  detailAddressInput: {
    minHeight: 90, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: '#D9E4F2', borderRadius: 10,
    backgroundColor: '#FFFFFF', fontSize: 14, color: '#334155',
  },
});
