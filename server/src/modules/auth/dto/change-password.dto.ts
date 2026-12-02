
import { IsNotEmpty, IsString, Matches } from 'class-validator';

// Same strength rule as registration
const STRONG_PASSWORD =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Your current password is required.' })
  currentPassword: string;

  @IsString()
  @Matches(STRONG_PASSWORD, {
    message:
      'Password must be 8+ characters with uppercase, lowercase, number and special character.',
  })
  newPassword: string;
}
