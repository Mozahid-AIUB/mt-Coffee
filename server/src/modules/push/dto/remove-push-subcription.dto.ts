import {
    IsNotEmpty,
    IsString,
    MaxLength,
  } from 'class-validator';

  export class RemovePushSubscriptionDto {
    // Either a browser's Web Push endpoint URL or an Expo push token: the
    // endpoint column holds both, and either identifies one device. It is
    // not validated as a URL, because an Expo token is not one.
    @IsString()
    @IsNotEmpty()
    @MaxLength(512)
    endpoint: string;
  }
