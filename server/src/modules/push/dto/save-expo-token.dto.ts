
import { Matches } from 'class-validator';

// Expo issues tokens in exactly this shape. Checking it here keeps anything
// that is not an Expo token out of the table, where it would sit forever
// failing to deliver.
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/;

export class SaveExpoTokenDto {
  @Matches(EXPO_TOKEN, {
    message: 'token must be an Expo push token.',
  })
  token: string;
}
