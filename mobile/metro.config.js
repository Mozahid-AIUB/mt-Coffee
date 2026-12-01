// Expo's default Metro config. expo-router needs it to find app/ and to
// resolve its own entry point, which the bare Metro defaults do not do.
const { getDefaultConfig } = require("expo/metro-config");

module.exports = getDefaultConfig(__dirname);
