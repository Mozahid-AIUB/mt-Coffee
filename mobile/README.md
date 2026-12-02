# Manush Lunch — mobile app

The Android and iOS client for lunch check-in and snack orders. It talks to
the same NestJS API as the web client, so there is no second source of truth
for cut-off times, roles or order state.

## Running it

```bash
npm install
npx expo start
```

The API URL comes from `.env`:

```
EXPO_PUBLIC_API_URL=http://localhost:4000/api
```

On a real device, `localhost` is the phone, not your machine. Use the LAN IP:

```
EXPO_PUBLIC_API_URL=http://192.168.0.105:4000/api
```

## Layout

```
app/              expo-router routes — one file per screen
  (auth)/         login, register
  (tabs)/         employee: lunch, snacks, me
  (admin)/        tea service: orders, menu, report, me
src/
  api/            one module per API area
  components/     shared UI
  context/        AuthContext
  hooks/
  theme/          colours, spacing, type scale
  utils/          dhaka.js, validators.js, push.js, haptics.js, prefs.js
```

`src/` mirrors `client/src/` so logic ports between the two clients.
`dhaka.js` and `useNow.js` are byte-for-byte copies of the web client's:
both are pure arithmetic, and keeping them identical is what stops the two
clients disagreeing about when check-in closes.

`app/` is separate because expo-router treats every file under it as a route.

## Push notifications

The server sends through [Expo's push service][expo-push], which fans out to
FCM on Android and APNs on iOS. Nothing in this repo talks to Firebase
directly, and no push credentials are stored here.

**Expo Go cannot receive push notifications** (removed for Android in SDK 53).
Testing them needs a development or production build.

### What a build needs

**Android** — FCM is the only way to reach an Android device, so a Firebase
project is required even though no Firebase code is involved:

1. Create a free Firebase project and add an Android app with the package
   name from `app.json` (`com.manushtech.lunch`)
2. Download `google-services.json`
3. Upload it to EAS: `eas credentials` → Android → Google Service Account

**iOS** — Expo manages the APNs key. An Apple Developer account is required.

**Both** — `app.json` needs the real EAS project ID in
`extra.eas.projectId`; `eas init` fills it in. Without it the app cannot
obtain a push token and notifications stay off.

### How it works here

| | |
|---|---|
| Permission | Asked from the Me tab, never on launch |
| Token | `POST /push/expo-token`, stored with `channel = EXPO` |
| Turning it off | `DELETE /push/subscribe` with the token as `endpoint` |
| Lunch reminder | Server-side cron, an hour before each menu's cut-off, to everyone who has not checked in |
| New snack order | Sent to the tea service role as the order is placed |
| Tapping one | Routes to the lunch screen or the order queue, including from a cold start |

A device that uninstalls the app is dropped automatically: Expo reports
`DeviceNotRegistered` and the server deletes that subscription.

## Building

```bash
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

Both run on EAS servers, so the iOS build works from Windows.

[expo-push]: https://docs.expo.dev/push-notifications/sending-notifications/
