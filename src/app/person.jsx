// Màn Cá nhân dùng chung cho SENDER và DRIVER.
// ✏️ SỬA: trước đây là dữ liệu cứng của tài xế ("Nguyễn Đăng Thành", 4.9 sao, xe Honda...) và mọi nút đều trỏ về route của driver
// => sender vào là sai hoàn toàn. Giờ dữ liệu lấy từ API theo role:
//   DRIVER: GET /users/search (+ vehicle) và GET /drivers/total_tk
//   SENDER: GET /users/search_sender và GET /orders/sender (tự đếm số đơn)
// Các mục chưa có backend (đổi ảnh đại diện, giấy tờ, thông báo đơn mới) đã bỏ/ẩn thay vì giả vờ hoạt động.
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { goBackSafe } from '../utils/navigation';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatRating } from '../utils/order';

// ==================== COLORS ====================

const COLORS = {
    primary: '#00193C',
    primaryContainer: '#0F2E5A',
    secondary: '#006591',
    secondaryContainer: '#39B8FD',

    background: '#F8F9FF',
    surface: '#FFFFFF',
    surfaceLow: '#EFF4FF',
    surfaceContainer: '#E5EEFF',
    surfaceHigh: '#DCE9FF',

    text: '#0B1C30',
    textSecondary: '#44474F',
    outline: '#747780',

    success: '#059669',
    successBackground: '#ECFDF5',

    amber: '#D97706',

    error: '#BA1A1A',
    errorContainer: '#FFDAD6',
};


// ==================== MAIN SCREEN ====================

export default function Person() {
    const router = useRouter();
    const { signOut, role } = useAuth();
    const insets = useSafeAreaInsets();
    const isDriver = role === 'DRIVER';

    const [profile, setProfile] = useState(null);
    const [stats, setStats] = useState(null); // { label, value }[] tuỳ role
    const [loading, setLoading] = useState(true);

    // tải lại mỗi lần vào màn hình để số liệu luôn mới
    useFocusEffect(
        useCallback(() => {
            const load = async () => {
                try {
                    if (isDriver) {
                        const [user, tk] = await Promise.all([
                            axiosClient.get('/users/search', { skipGlobalLoading: true }),
                            axiosClient.get('/drivers/total_tk', { skipGlobalLoading: true }),
                        ]);
                        setProfile(user.data);
                        setStats([
                            { icon: 'local-shipping', label: 'Tổng chuyến', value: tk.data?.total_trip ?? 0 },
                            { icon: 'payments', label: 'Thu nhập tháng này', value: formatCurrency(tk.data?.totalEarnings ?? 0) },
                            { icon: 'star', label: `Đánh giá (${tk.data?.ratingCount ?? 0})`, value: formatRating(tk.data?.averageRating) },
                        ]);
                    } else {
                        const [user, list] = await Promise.all([
                            axiosClient.get('/users/search_sender', { skipGlobalLoading: true }),
                            axiosClient.get('/orders/sender', { skipGlobalLoading: true }),
                        ]);
                        setProfile(user.data);
                        const orders = Array.isArray(list.data) ? list.data : [];
                        setStats([
                            { icon: 'inventory-2', label: 'Tổng số đơn', value: orders.length },
                            { icon: 'check-circle', label: 'Đã giao', value: orders.filter((o) => o.status === 'DELIVERED').length },
                        ]);
                    }
                } catch (error) {
                    if (error.response?.status !== 401) {
                        Alert.alert('Lỗi tải dữ liệu', error.response?.data?.message || 'Không lấy được thông tin cá nhân!');
                    }
                } finally {
                    setLoading(false);
                }
            };
            load();
        }, [isDriver])
    );

    const handleLogout = () => {
        Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất?', [
            { text: 'Hủy', style: 'cancel' },
            {
                text: 'Đăng xuất',
                style: 'destructive',
                onPress: async () => {
                    try {
                        // xoá cả cờ "ghi nhớ thiết bị" để lần sau không còn tự điền số điện thoại cũ
                        await AsyncStorage.multiRemove(['rememberDevice', 'savedPhonenumber']);
                        await signOut(); // Stack.Protected tự đưa về /login
                    } catch {
                        Alert.alert('Lỗi', 'Không thể đăng xuất. Vui lòng thử lại.');
                    }
                },
            },
        ]);
    };

    const handleCallSupport = () => {
        Linking.openURL('tel:19006868').catch(() => {
            Alert.alert('Thông báo', 'Không thể thực hiện cuộc gọi.');
        });
    };

    const handleOrders = () => router.push(isDriver ? '/(driver)/order_driver' : '/(sender)/history');

    if (loading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={COLORS.secondary} />
            </View>
        );
    }

    const initial = (profile?.fullName || '?').trim().charAt(0).toUpperCase();

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

            <View style={[styles.header, { paddingTop: insets.top }]}>
                <TouchableOpacity style={styles.notificationButton} onPress={() => goBackSafe(router)}>
                    <MaterialIcons name="arrow-back" size={24} color={COLORS.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Cá Nhân</Text>
                <View style={styles.notificationButton} />
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}
                showsVerticalScrollIndicator={false}
            >
                {/* PROFILE */}
                <View style={styles.profileCard}>
                    <View style={styles.profileTop}>
                        <View style={styles.avatarWrapper}>
                            <View style={[styles.avatar, { alignItems: 'center', justifyContent: 'center' }]}>
                                <Text style={{ fontSize: 26, fontWeight: '700', color: COLORS.primary }}>{initial}</Text>
                            </View>
                        </View>

                        <View style={styles.profileInfo}>
                            <Text style={styles.profileName} numberOfLines={1}>{profile?.fullName}</Text>
                            <Text style={styles.phoneNumber}>{profile?.phoneNumber}</Text>
                            {!!profile?.email && <Text style={styles.phoneNumber} numberOfLines={1}>{profile.email}</Text>}
                            <View style={styles.verifiedBadge}>
                                <View style={styles.verifiedDot} />
                                <Text style={styles.verifiedText}>{isDriver ? 'Tài xế' : 'Người gửi hàng'}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.statsContainer, { flexWrap: 'wrap', gap: 10 }]}>
                        {stats?.map((st) => (
                            <View key={st.label} style={[styles.statItem, { minWidth: '45%' }]}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name={st.icon} size={20} color={COLORS.primary} />
                                </View>
                                <View style={styles.statInfo}>
                                    <Text style={[styles.statNumber, { fontSize: 16 }]}>{st.value}</Text>
                                    <Text style={styles.statLabel}>{st.label}</Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                {/* THÔNG TIN */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>{isDriver ? 'PHƯƠNG TIỆN' : 'THÔNG TIN LIÊN HỆ'}</Text>
                        <TouchableOpacity onPress={() => router.push('/edit_profile')} hitSlop={8}>
                            <Text style={styles.sectionRight}>Chỉnh sửa</Text>
                        </TouchableOpacity>
                    </View>
                    <View style={styles.sectionCard}>
                        {isDriver ? (
                            <View style={styles.infoItem}>
                                <View style={styles.infoLeft}>
                                    <View style={styles.iconBox}>
                                        <MaterialIcons name="local-shipping" size={20} color={COLORS.primary} />
                                    </View>
                                    <View style={styles.infoContent}>
                                        <Text style={styles.infoTitle}>{profile?.vehicleType || 'Chưa cập nhật loại xe'}</Text>
                                        {!!profile?.vehicleNumber && <Text style={styles.vehicleNumber}>{profile.vehicleNumber}</Text>}
                                    </View>
                                </View>
                            </View>
                        ) : null}

                        <View style={styles.infoItem}>
                            <View style={styles.infoLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="location-on" size={20} color={COLORS.primary} />
                                </View>
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoSubtitle}>{isDriver ? 'Địa chỉ' : 'Địa chỉ lấy hàng mặc định'}</Text>
                                    <Text style={styles.infoTitle}>{profile?.address || 'Chưa cập nhật'}</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                </View>

                {/* TÀI KHOẢN */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>TÀI KHOẢN & BẢO MẬT</Text>
                    </View>
                    <View style={styles.sectionCard}>
                        <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={() => router.push('/edit_profile')}>
                            <View style={styles.settingLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="edit" size={20} color={COLORS.primary} />
                                </View>
                                <Text style={styles.settingText}>{isDriver ? 'Chỉnh sửa thông tin & phương tiện' : 'Chỉnh sửa thông tin & địa chỉ'}</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={22} color={COLORS.outline} />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={() => router.push('/change_password')}>
                            <View style={styles.settingLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="lock" size={20} color={COLORS.primary} />
                                </View>
                                <Text style={styles.settingText}>Đổi mật khẩu</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={22} color={COLORS.outline} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* HỖ TRỢ */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>HỖ TRỢ & VẬN HÀNH</Text>
                    </View>
                    <View style={styles.sectionCard}>
                        <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={handleOrders}>
                            <View style={styles.settingLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="receipt-long" size={20} color={COLORS.primary} />
                                </View>
                                <Text style={styles.settingText}>{isDriver ? 'Lịch sử đơn đã giao' : 'Lịch sử đơn hàng'}</Text>
                            </View>
                            <MaterialIcons name="chevron-right" size={22} color={COLORS.outline} />
                        </TouchableOpacity>

                        <View style={styles.hotlineItem}>
                            <View style={styles.settingLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="support-agent" size={20} color={COLORS.primary} />
                                </View>
                                <View style={styles.hotlineInfo}>
                                    <Text style={styles.settingText}>{isDriver ? 'Tổng đài hỗ trợ tài xế' : 'Tổng đài hỗ trợ khách hàng'}</Text>
                                    <Text style={styles.hotlineNumber}>
                                        1900 6868<Text style={styles.hotlineTime}> (24/7)</Text>
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity style={styles.callButton} onPress={handleCallSupport}>
                                <MaterialIcons name="call" size={18} color={COLORS.surface} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.versionItem}>
                            <View style={styles.settingLeft}>
                                <View style={styles.iconBox}>
                                    <MaterialIcons name="info" size={20} color={COLORS.primary} />
                                </View>
                                <Text style={styles.settingText}>Phiên bản ứng dụng</Text>
                            </View>
                            <Text style={styles.versionText}>v1.0.0</Text>
                        </View>
                    </View>
                </View>

                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
                    <MaterialIcons name="logout" size={20} color="#93000A" />
                    <Text style={styles.logoutText}>Đăng xuất tài khoản</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

// ==================== STYLESHEET ====================

const styles = StyleSheet.create({

    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },

    // HEADER

    header: {
        minHeight: 56,
        paddingHorizontal: 16,
        paddingBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: COLORS.background,
        borderBottomWidth: 0.5,
        borderBottomColor: '#E5E7EB',
    },

    headerTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.text,
    },

    headerRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },

    notificationButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },

    headerAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },

    // CONTENT

    scrollView: {
        flex: 1,
    },

    content: {
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 24,
    },

    // PROFILE CARD

    profileCard: {
        backgroundColor: COLORS.surface,
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,

        shadowColor: '#0B1C30',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
    },

    profileTop: {
        flexDirection: 'row',
        alignItems: 'center',
    },

    avatarWrapper: {
        position: 'relative',
        marginRight: 14,
    },

    avatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: COLORS.surfaceContainer,
    },

    cameraButton: {
        position: 'absolute',
        right: -3,
        bottom: -3,
        width: 25,
        height: 25,
        borderRadius: 13,
        backgroundColor: COLORS.primary,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 3,
    },

    profileInfo: {
        flex: 1,
        minWidth: 0,
    },

    profileName: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.text,
    },

    phoneNumber: {
        fontSize: 12,
        color: COLORS.textSecondary,
        marginTop: 4,
    },

    verifiedBadge: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surfaceContainer,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 20,
        marginTop: 7,
    },

    verifiedDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: COLORS.secondary,
        marginRight: 6,
    },

    verifiedText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#004666',
    },

    // STATISTICS

    statsContainer: {
        flexDirection: 'row',
        backgroundColor: COLORS.surfaceLow,
        borderRadius: 9,
        padding: 10,
        marginTop: 18,
    },

    statItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 4,
    },

    statInfo: {
        marginLeft: 10,
    },

    statNumber: {
        fontSize: 20,
        fontWeight: '700',
        color: COLORS.text,
    },

    statLabel: {
        fontSize: 10,
        color: COLORS.textSecondary,
        marginTop: 3,
    },

    ratingRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },

    ratingStar: {
        fontSize: 14,
        color: COLORS.amber,
        marginLeft: 4,
    },

    // ICON BOX

    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 9,
        backgroundColor: COLORS.surfaceContainer,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },

    // SECTION

    section: {
        marginBottom: 20,
    },

    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 4,
        marginBottom: 9,
    },

    sectionTitle: {
        fontSize: 11,
        fontWeight: '700',
        color: COLORS.textSecondary,
        letterSpacing: 0.7,
    },

    sectionRight: {
        fontSize: 11,
        fontWeight: '600',
        color: COLORS.secondary,
    },

    sectionCard: {
        backgroundColor: COLORS.surface,
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 6,

        shadowColor: '#0B1C30',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.03,
        shadowRadius: 5,
        elevation: 1,
    },

    // VEHICLE AND DOCUMENTS

    infoItem: {
        minHeight: 65,
        backgroundColor: COLORS.background,
        borderRadius: 9,
        padding: 9,
        marginVertical: 3,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },

    infoLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        minWidth: 0,
    },

    infoContent: {
        flex: 1,
        marginLeft: 10,
    },

    infoTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.text,
    },

    infoSubtitle: {
        fontSize: 11,
        color: COLORS.textSecondary,
        marginTop: 4,
    },

    vehicleNumber: {
        alignSelf: 'flex-start',
        fontSize: 11,
        fontWeight: '700',
        color: COLORS.text,
        backgroundColor: COLORS.surfaceHigh,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 4,
        marginTop: 5,
    },

    statusContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 5,
    },

    statusDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: COLORS.success,
        marginRight: 5,
    },

    statusText: {
        fontSize: 10,
        color: COLORS.textSecondary,
    },

    approvedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.successBackground,
        paddingHorizontal: 7,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 5,
    },

    approvedText: {
        fontSize: 10,
        fontWeight: '600',
        color: '#047857',
        marginLeft: 3,
    },

    // SETTING ITEMS

    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 8,
        paddingVertical: 9,
        minHeight: 57,
        borderRadius: 8,
    },

    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        minWidth: 0,
    },

    settingText: {
        fontSize: 14,
        fontWeight: '500',
        color: COLORS.text,
        marginLeft: 10,
        flexShrink: 1,
    },

    // NOTIFICATION

    notificationItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: COLORS.background,
        paddingHorizontal: 8,
        paddingVertical: 9,
        borderRadius: 8,
        minHeight: 65,
    },

    notificationInfo: {
        flex: 1,
        marginLeft: 10,
    },

    notificationSubtitle: {
        fontSize: 10,
        color: COLORS.secondary,
        marginTop: 4,
    },

    // HOTLINE

    hotlineItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: COLORS.background,
        padding: 9,
        borderRadius: 8,
        minHeight: 65,
        marginVertical: 3,
    },

    hotlineInfo: {
        marginLeft: 10,
        flex: 1,
    },

    hotlineNumber: {
        fontSize: 12,
        fontWeight: '700',
        color: COLORS.secondary,
        marginTop: 4,
    },

    hotlineTime: {
        fontSize: 11,
        fontWeight: '400',
        color: COLORS.textSecondary,
    },

    callButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: COLORS.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },

    // VERSION

    versionItem: {
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 8,
        paddingVertical: 8,
    },

    versionText: {
        fontSize: 10,
        fontWeight: '700',
        color: COLORS.textSecondary,
        backgroundColor: COLORS.surfaceHigh,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderRadius: 5,
    },

    // LOGOUT

    logoutButton: {
        height: 48,
        borderRadius: 11,
        backgroundColor: COLORS.errorContainer,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },

    logoutText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#93000A',
        marginLeft: 8,
    },

});
