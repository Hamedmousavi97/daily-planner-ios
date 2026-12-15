# Daily Planner

A dark-mode habit tracker and daily planner for iOS and Android, built with React Native and Expo.

I built it to replace three apps I was juggling: a habit tracker, a to-do list and a morning news and weather check. It puts habits, tasks and a short daily briefing in one place, and adds an optional AI coach that reviews your week.

## Features

- **Today:** a daily score, today's focus, and the habits and tasks due today.
- **Habits:** good and bad habits, binary or counted, with streaks and reminders.
- **Todos:** one-off and repeating tasks with due dates.
- **Calendar and reports:** day-by-day history and weekly charts.
- **Briefing:** local weather, top news in the categories you choose, and a quote.
- **AI coach:** weekly review, habit suggestions and streak recovery tips (optional, uses your own OpenRouter key).

## Screenshots

Coming soon.

## Tech

- Expo SDK 54, React Native 0.81, TypeScript
- expo-router for navigation, Zustand for state, AsyncStorage for local data
- expo-notifications for reminders, react-native-gifted-charts for reports

## How it is organised

| Folder | What is in it |
| --- | --- |
| `domain/` | Pure logic for habits, todos, streaks and scoring. No React. |
| `store/` | Zustand stores that load and save to the device |
| `app/` | Screens, using expo-router file-based routes |
| `components/` | Shared UI pieces |
| `services/` | The AI coach client |
| `scripts/` | A logic check for streaks, scoring and tasks |

## Run it

You need Node 20 or later and the Expo Go app, or Xcode or Android Studio for a simulator.

```bash
git clone https://github.com/Hamedmousavi97/daily-planner-ios.git
cd daily-planner-ios
npm install
cp .env.example .env.local   # optional: add your own API keys
npx expo start
```

Check the domain logic:

```bash
npx tsx scripts/check-domain-logic.ts
```

## API keys

The app works without any keys. The briefing and AI coach need your own free keys, from [OpenWeather](https://openweathermap.org/api), [NewsAPI](https://newsapi.org) and [OpenRouter](https://openrouter.ai). Add them in the app's Settings screen, or in `.env.local` for development. Keys are stored only on your device. `.env.local` is git-ignored, so never commit it.

## History

This repo started as a SwiftUI app in April 2026. I rewrote it in React Native so it runs on both iOS and Android. The SwiftUI version is kept on the branch [`swiftui-v1`](https://github.com/Hamedmousavi97/daily-planner-ios/tree/swiftui-v1).
