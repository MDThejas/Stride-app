# STRIDE Mobile (Expo)

This folder contains the Android/iOS app being built alongside the existing STRIDE website.

## Stack
- React Native + Expo
- Expo Router
- TypeScript
- Supabase Auth and PostgreSQL (same Supabase project as the website)

## Setup
1. Install Node.js LTS.
2. From this folder run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the public values for the existing STRIDE Supabase project.
5. Run `npx expo start` and scan the QR code with Expo Go, or press `a` to launch an Android emulator.

Never add the Supabase service-role key to this app. Only the public anon/publishable key belongs in a client application.

## Current progress
- Expo app structure created.
- STRIDE dark theme and purple accent tokens added from the website design.
- Login and signup use the existing Supabase Auth project.
- A protected starter home screen checks the signed-in user and supports logout.

The activity, goal, statistics, achievements and social screens are the next migration steps. The website and backend remain unchanged.
