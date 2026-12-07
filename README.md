# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Thông báo đơn hàng trên Android

Khi người gửi đăng nhập hoặc mở lại phiên đã lưu, app xin quyền thông báo, tạo kênh `orders` và đăng ký Expo Push Token bằng `PUT /users/me/push-device` trên API đã cấu hình. Khi đăng xuất, app dùng `DELETE` trên cùng endpoint để gỡ thiết bị trước khi xóa phiên. Cả hai yêu cầu dùng JWT và body `{ "expoPushToken": "..." }`; app không gửi ID người nhận hoặc giữ khóa dịch vụ Firebase.

Kiểm tra trên bản development hoặc APK thật: đăng nhập người gửi, cho phép thông báo và khóa màn hình. Trên thiết bị khác, đăng nhập tài xế và cập nhật một bước của đơn thuộc người gửi đó. Cần dùng backend đã triển khai hỗ trợ đăng ký thiết bị và gửi push; gửi thử từ trang Expo chỉ kiểm tra cấu hình thiết bị, không kiểm tra luồng đơn hàng.

Khi màn hình đơn của người gửi đang mở, app tải lại dữ liệu khi nhận push trạng thái và khi quay lại từ nền. Trong lúc xem đơn, app cũng kiểm tra mỗi 15 giây để không phụ thuộc hoàn toàn vào quyền thông báo. Các lần cập nhật này không bật vòng xoay tải.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
