# Aurelia customer app (Expo)

This Expo app uses React Native primitives and runs on Android/iOS with Expo Go and on web with React Native Web. The first screen starts with a hotel search card, date calendar, guest counters, and room choices in a booking-marketplace style.

## Setup

```bash
npm install
npx expo install --fix
```

Configure `EXPO_PUBLIC_API_URL` in `.env`. For a physical phone, use the computer's LAN IPv4 address, e.g. `http://192.168.1.10:4000`; do not use `localhost` on a phone.

## Run

```bash
npx expo start       # Expo Go
npx expo start --web # browser
```

Start the root booking API (`npm run api`) before submitting reservations. Check-in defaults to today and check-out to tomorrow. Past dates are disabled in the calendar and rejected again by the backend; when check-in changes, check-out is moved forward if needed.


### API address on a physical iPhone/Android device

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to the computer's active Wi-Fi/Ethernet IPv4 address, not `localhost` and not a virtual adapter address. Start the API with `npm run api`; the server prints available IPv4 addresses. From the phone, open `http://COMPUTER_IP:4000/api/health` in a browser. Allow Node.js through Windows Firewall on Private networks if it cannot connect. Restart Expo with `npx expo start --clear` after changing `.env`.

### Booking contact validation

Email must end in `@gmail.com`. Phone must be exactly 10 digits and start with `0`. Both the mobile/web forms and the API validate these rules; the API is authoritative.

Sửa API trong 2 chỗ: 
.env.example
App.js